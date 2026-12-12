import { expect, test } from "bun:test";
import { convertSource } from "./providers";
const row = {
  suite: "QA",
  task: "Grade",
  model: "A",
  pass: false,
  usd: 0,
  experimentId: "run",
  datasetVersion: "v1",
  secret: "hidden",
};
const convert = (s: string, x: any) =>
  convertSource(s, x, "project", "run", "v1");
test("adapters agree and drop raw fields", () => {
  for (const r of [
    convert("omni", { status: "Complete", rows: [{ ...row, pass: "false" }] }),
    convert("langsmith", [{ extra: { metadata: row } }]),
    convert("posthog", {
      columns: Object.keys(row),
      results: [Object.values(row)],
    }),
  ]) {
    expect(r.suites[0].runs).toEqual([
      { model: "A", task: "Grade", pass: false, usd: 0 },
    ]);
    expect(JSON.stringify(r)).not.toContain("hidden");
  }
});
test("partial, malformed and mixed datasets fail closed", () => {
  expect(() =>
    convert("omni", {
      status: "Complete",
      rows: [row],
      statistics: { partialResults: { partialResultsDetected: true } },
    }),
  ).toThrow();
  expect(() => convert("posthog", { hasMore: true })).toThrow();
  expect(() =>
    convert("langsmith", [{ ...row, datasetVersion: "v2" }]),
  ).toThrow();
  expect(() => convert("langsmith", [{ ...row, pass: "unknown" }])).toThrow();
});
