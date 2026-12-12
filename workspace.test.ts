import { test, expect } from "bun:test";
import { fromOmni } from "./connectors/omni";
import { connector } from "./connectors/sync";
import { grade, workspace } from "./workspace";
import { pilots } from "./examples/pilots";
import { replay } from "./offline";
import demo from "./examples/omni.json";
import { service } from "./server";
import { Database } from "bun:sqlite";
import { validate } from "./validate.js";
const sample = fromOmni(demo, "test", "v1");
test("independent scoring and private fields", () => {
  for (const method of ["Exact match", "score:quality"]) {
    const report = validate(grade(sample, 0, method, 0.8, "one"));
    expect(report.suites[0].runs.map((r) => r.pass)).toEqual([true, false]);
    expect(JSON.stringify(report)).not.toContain("2 + 3");
  }
  expect(() => grade(sample, 0, "score:missing", 1, "two")).toThrow();
  for (const s of Object.values(pilots))
    expect(
      grade(s, 0, "Exact match", 1, "pilot").suites[0].runs.length,
    ).toBeGreaterThan(10);
});
test("Omni joins by explicit case and rejects ambiguous or partial data", () => {
  const row = { ...demo.rows[1], experimentId: "new" };
  expect(
    fromOmni({ status: "Complete", rows: [row] }, "test", "v1", sample)
      .experiments[1].attempts[0].caseId,
  ).toBe("two");
  for (const x of [
    { ...row, caseId: "unknown" },
    { ...row, expected: "x" },
    { ...row, caseId: undefined },
  ])
    expect(() =>
      fromOmni({ status: "Complete", rows: [x] }, "test", "v1", sample),
    ).toThrow();
  expect(() =>
    fromOmni({ ...demo, nextToken: "next" }, "test", "v1"),
  ).toThrow();
  expect(() => workspace({ ...sample, cases: [] })).toThrow();
});
test("sync preserves historical references and feedback without browser credentials", async () => {
  const source = connector(
    {
      async *listDatasets() {
        yield { id: "private", name: "hidden" };
        yield { id: "set", name: "Demo" };
      },
      async *listProjects() {
        yield {
          id: "p",
          name: "Model",
          extra: { metadata: { dataset_version: "v1" } },
        };
      },
      async *listExamples({ asOf }) {
        yield {
          id: "c",
          inputs: { q: "x" },
          outputs: { a: asOf ? "old" : "new" },
          modified_at: "v2",
        };
      },
      runs: {
        async *query() {
          yield {
            project_id: "p",
            id: "r",
            reference_example_id: "c",
            outputs: { a: "old" },
            feedback_stats: { quality: { avg: 0 } },
          };
        },
      },
    } as any,
    ["set"],
  );
  const key = "t".repeat(32);
  const serve = service(new Database(":memory:"), key, "", source);
  const get = (q, secret = key) =>
    serve(
      new Request("http://localhost/api/v1/langsmith" + q, {
        headers: { authorization: "Bearer " + secret },
      }),
    );
  expect((await get("", "wrong")).status).toBe(401);
  expect(await (await get("")).json()).toEqual([{ id: "set", name: "Demo" }]);
  const [current, old] = await (await get("?dataset=set")).json();
  expect(current.version).toBe("v2");
  expect(
    grade(old, 0, "Exact match", 1, "a").suites[0].runs[0].pass,
  ).toBeTrue();
  expect(
    grade(old, 0, "score:quality", 0.5, "b").suites[0].runs[0].pass,
  ).toBeFalse();
});
test("real local target receives inputs and produces new outputs", async () => {
  const result = await replay(
    sample,
    [process.execPath, "examples/runner.ts"],
    "sum",
  );
  expect(
    grade(result, 1, "Exact match", 0, "new").suites[0].runs.every(
      (r) => r.pass,
    ),
  ).toBeTrue();
});
