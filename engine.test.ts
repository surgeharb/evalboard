import { test, expect } from "bun:test";
import { engineSnapshot } from "./engine";
import sample from "./examples/engine.json";
import { grade } from "./workspace";
const plan = () =>
  structuredClone(sample) as Parameters<typeof engineSnapshot>[0];
test("paired engine attempts preserve errors, exclude raw evidence from report", () => {
  const fixture = plan();
  fixture.runs[1].status = "timeout";
  const r = grade(engineSnapshot(fixture), 0, "score:accepted", 1, "test");
  expect(r.suites[0].runs.filter((r) => !r.pass)).toHaveLength(2);
  expect(JSON.stringify(r)).not.toContain("headSha");
});
test("unmatched historical context, missing or duplicate attempts block grading", () => {
  const missing = plan();
  missing.runs.pop();
  expect(() => engineSnapshot(missing)).toThrow();
  const duplicate = plan();
  duplicate.runs[0] = duplicate.runs[1];
  expect(() => engineSnapshot(duplicate)).toThrow();
  const changed = plan();
  changed.runs[1].headSha = "d".repeat(40);
  expect(() => engineSnapshot(changed)).toThrow();
});
