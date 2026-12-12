import { validate } from "./validate.js";
type Query = {
  status: string;
  nextToken?: string;
  statistics?: { recordsMatched?: number };
  results: { field: string; value: string }[][];
};
export function ingest(
  input: Query | any,
  project: string,
  experimentId: string,
  datasetVersion: string,
) {
  const meta = { schemaVersion: 1, project, experimentId, datasetVersion };
  if (input.suites) {
    validate(input);
    if (input.schemaVersion) throw Error("Already versioned");
    return validate({ ...input, ...meta });
  }
  if (
    input.status !== "Complete" ||
    input.nextToken ||
    !Array.isArray(input.results) ||
    input.statistics?.recordsMatched > input.results.length
  )
    throw Error("Expected complete, untruncated CloudWatch attempt rows");
  const groups = new Map();
  for (const fields of input.results as Query["results"]) {
    const values = Object.fromEntries(
      fields.map(({ field, value }) => [field, value]),
    );
    const { suite, task, model, pass } = values;
    if (!["true", "false"].includes(pass)) throw Error("Missing boolean pass");
    if (!groups.has(suite)) groups.set(suite, []);
    const run = { task, model, pass: pass === "true" };
    for (const key of ["ms", "usd", "tokens", "tools", "approvals"]) {
      if (values[key] === undefined) continue;
      if (!values[key].trim()) throw Error("Empty " + key);
      run[key] = Number(values[key]);
    }
    groups.get(suite).push(run);
  }
  return validate({
    ...meta,
    title: "Model standings",
    label: "CloudWatch Logs Insights",
    suites: Array.from(groups, ([name, runs]) => ({
      name,
      method:
        "One graded event per attempt. Pass supplied by the evaluation harness.",
      runs,
    })),
  });
}
if (import.meta.main) {
  const [file, out, project, id, dataset] = Bun.argv.slice(2);
  if (!dataset || file === out)
    throw Error(
      "Usage: bun ingest.ts input.json output.json project experiment dataset",
    );
  await Bun.write(
    out,
    JSON.stringify(
      ingest(await Bun.file(file).json(), project, id, dataset),
      null,
      2,
    ),
  );
}
