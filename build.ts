import { join } from "node:path";

export type Trial = {
  model: string;
  task: string;
  pass: boolean;
  ms?: number;
  usd?: number;
  tokens?: number;
  tools?: number;
  approvals?: number;
  note?: string;
};
export type Board = {
  title: string;
  label: string;
  suites: { name: string; method: string; runs: Trial[] }[];
};

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
function fields(obj: object, required: string[], optional: string[] = []) {
  check(
    obj &&
      typeof obj === "object" &&
      Object.keys(obj).every((k) => [...required, ...optional].includes(k)),
    "Unexpected field",
  );
  for (const key of required)
    check(typeof obj[key] === "string" && obj[key].trim(), "Missing " + key);
}
export function validate(data: Board) {
  fields(data, ["title", "label"], ["suites"]);
  check(Array.isArray(data.suites) && data.suites.length, "No suites");
  const names = new Set();
  for (const s of data.suites) {
    fields(s, ["name", "method"], ["runs"]);
    check(!names.has(s.name), "Duplicate suite");
    names.add(s.name);
    check(Array.isArray(s.runs) && s.runs.length, "No runs");
    for (const r of s.runs) {
      const metrics = ["ms", "usd", "tokens", "tools", "approvals"];
      fields(r, ["model", "task"], ["pass", "note", ...metrics]);
      check(
        typeof r.pass === "boolean" &&
          (r.note === undefined || typeof r.note === "string"),
        "Invalid result",
      );
      for (const k of metrics)
        if (r[k] !== undefined)
          check(
            Number.isFinite(r[k]) &&
              r[k] >= 0 &&
              (["ms", "usd"].includes(k) || Number.isSafeInteger(r[k])),
            "Invalid " + k,
          );
    }
  }
  return data;
}
export async function render(data: Board) {
  const html = await Bun.file(join(import.meta.dir, "board.html")).text();
  return html.replace("/*DATA*/", () =>
    JSON.stringify(validate(data)).replaceAll("<", "\\u003c"),
  );
}
if (import.meta.main) {
  const [, , input, output] = Bun.argv;
  check(
    input && output?.endsWith(".html"),
    "Usage: bun build.ts input.json output.html",
  );
  await Bun.write(output, await render(await Bun.file(input).json()));
}
