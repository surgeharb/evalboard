import { validate, type Board } from "./build";

// A missing model, suite or task must fail the gate even if all reported attempts passed.
export function failures(expected: Board, actual: Board) {
  const issues: string[] = [];
  if (
    expected.project !== actual.project ||
    expected.datasetVersion !== actual.datasetVersion
  )
    issues.push("Project or dataset mismatch");
  for (const suite of validate(expected).suites) {
    const observed =
      validate(actual).suites.find((s) => s.name === suite.name)?.runs ?? [];
    const key = (r: (typeof observed)[number]) =>
      JSON.stringify([r.model, r.task]);
    for (const id of new Set(suite.runs.map(key))) {
      const required = suite.runs.filter((r) => key(r) === id).length;
      const found = observed.filter((r) => key(r) === id);
      if (found.length < required)
        issues.push(
          suite.name + " " + id + " missing " + (required - found.length),
        );
    }
  }
  for (const s of actual.suites)
    for (const r of s.runs)
      if (!r.pass) issues.push([s.name, r.model, r.task, "failed"].join(" / "));
  return issues;
}
if (import.meta.main) {
  const [expected, actual] = Bun.argv.slice(2);
  if (!expected || !actual)
    throw Error("Usage: bun check.ts required.json current.json");
  const issues = failures(
    await Bun.file(expected).json(),
    await Bun.file(actual).json(),
  );
  if (issues.length) {
    console.error(issues.join("\n"));
    process.exitCode = 1;
  } else console.log("All required checks passed");
}
