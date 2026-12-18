import { replay } from "./offline";
import { configuredSource } from "./connectors/sync";
import { mkdirSync } from "node:fs";
import { validate } from "./validate.js";
import { render } from "./build";
import { Database } from "bun:sqlite";
import { timingSafeEqual } from "node:crypto";

export function service(
  db: Database,
  token: string,
  page: string,
  source?: ReturnType<typeof configuredSource>,
  runner?: string[],
) {
  if (Buffer.byteLength(token) < 32)
    throw Error(
      "Set EVALS_BENCH_TOKEN to a random secret of at least 32 bytes",
    );
  db.run(
    "CREATE TABLE IF NOT EXISTS reports (project TEXT, experiment TEXT, dataset TEXT, body TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(project,experiment))",
  );
  const list = db.query(
    "SELECT project,experiment,dataset,created FROM reports ORDER BY created DESC, rowid DESC",
  );
  const find = db.query(
    "SELECT body FROM reports WHERE project=? AND experiment=?",
  );
  const insert = db.query(
    "INSERT OR IGNORE INTO reports(project,experiment,dataset,body) VALUES(?,?,?,?)",
  );
  let running = false;
  const expected = Buffer.from("Bearer " + token);
  return async (req: Request) => {
    const url = new URL(req.url);
    const headers = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    };
    const json = (body: unknown, status = 200) =>
      Response.json(body, { status, headers });
    if (url.pathname === "/" && req.method === "GET")
      return new Response(
        runner
          ? page.replace(
              "</title>",
              '</title><meta name="local-runner" content="enabled">',
            )
          : page,
        {
          headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
        },
      );
    if (
      !["/api/v1/reports", "/api/v1/langsmith", "/api/v1/offline"].includes(
        url.pathname,
      )
    )
      return json({ error: "Not found" }, 404);
    const auth = Buffer.from(req.headers.get("authorization") ?? "");
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
      return json({ error: "Unauthorized" }, 401);
    if (url.pathname === "/api/v1/offline") {
      if (req.method !== "POST") return json({ error: "Use POST" }, 405);
      if (!runner)
        return json(
          { error: "Configure EVALS_BENCH_RUNNER on the server first." },
          503,
        );
      if (running) return json({ error: "Runner busy" }, 409);
      running = true;
      try {
        const { cases, project, version } = await req.json();
        if (!Array.isArray(cases) || cases.length > 100)
          return json({ error: "Limit 100 cases" }, 400);
        const result = await replay(
          { format: "evals-bench/1", cases, project, version, experiments: [] },
          runner,
          "Local runner",
        );
        return json(result.experiments[0]);
      } catch {
        return json(
          {
            error:
              "Local runner failed. Check input format and configured executable.",
          },
          422,
        );
      } finally {
        running = false;
      }
    }
    if (url.pathname === "/api/v1/langsmith") {
      if (req.method !== "GET") return json({ error: "Read only" }, 405);
      if (!source)
        return json(
          { error: "Set LANGSMITH_API_KEY on the team server and restart." },
          503,
        );
      const id = url.searchParams.get("dataset");
      try {
        return json(id ? await source.pull(id) : await source.catalog());
      } catch {
        return json(
          {
            error:
              "Sync failed. Check workspace access, dataset version and example references.",
          },
          502,
        );
      }
    }
    if (req.method === "GET") {
      if (!url.search) return json(list.all());
      const row = find.get(
        url.searchParams.get("project"),
        url.searchParams.get("experiment"),
      ) as { body: string } | null;
      return row
        ? json(JSON.parse(row.body))
        : json({ error: "Unknown experiment" }, 404);
    }
    if (req.method !== "POST")
      return json({ error: "Method not allowed" }, 405);
    let data;
    try {
      data = validate(await req.json());
      if (
        data.schemaVersion !== 1 ||
        data.suites.some((s) =>
          s.runs.some((r) => "note" in r || "evidence" in r),
        )
      )
        throw Error();
    } catch {
      return json(
        { error: "Expected v1 report without notes or evidence" },
        400,
      );
    }
    const body = JSON.stringify(data);
    const args = [data.project, data.experimentId];
    if (insert.run(...args, data.datasetVersion, body).changes)
      return json({ saved: true }, 201);
    const old = find.get(...args) as { body: string };
    return old.body === body
      ? json({ saved: false })
      : json({ error: "Experiment ID already used" }, 409);
  };
}
if (import.meta.main) {
  mkdirSync("private", { recursive: true, mode: 0o700 });
  const page = (
    await render(await Bun.file(import.meta.dir + "/examples/demo.json").json())
  ).replace("<!--MODE-->", '<meta name="runquilt-api" content="enabled">');
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: Number(process.env.PORT ?? 3921),
    maxRequestBodySize: 5 * 1024 * 1024,
    fetch: service(
      new Database(
        process.env.EVALS_BENCH_DB ??
          process.env.RUNQUILT_DB ??
          "private/reports.sqlite",
      ),
      process.env.EVALS_BENCH_TOKEN ?? process.env.RUNQUILT_TOKEN ?? "",
      page,
      configuredSource(),
      process.env.EVALS_BENCH_RUNNER
        ? JSON.parse(process.env.EVALS_BENCH_RUNNER)
        : undefined,
    ),
  });
  console.log(server.url.href);
}
