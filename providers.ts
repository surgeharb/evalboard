import { ingest } from "./ingest";

const keys = [
  "suite",
  "task",
  "model",
  "pass",
  "ms",
  "usd",
  "tokens",
  "tools",
  "approvals",
];
export function convertSource(
  source: string,
  input: any,
  project: string,
  experiment: string,
  dataset: string,
) {
  if (source === "logs") return ingest(input, project, experiment, dataset);
  let rows;
  let label;
  if (source === "omni") {
    if (
      input.status !== "Complete" ||
      input.nextToken ||
      input.NextToken ||
      input.statistics?.partialResults?.partialResultsDetected ||
      input.statistics?.recordsMatched > input.rows?.length
    )
      throw Error("Incomplete Omni result");
    rows = input.rows;
    label = "CloudWatch Omni";
  } else if (source === "posthog") {
    if (input.hasMore || input.error || input.results?.length >= 10000)
      throw Error("Incomplete PostHog result. Narrow the query.");
    rows = input.results.map((values: any[]) =>
      Object.fromEntries(
        input.columns.map((k: string, i: number) => [k, values[i]]),
      ),
    );
    label = "PostHog";
  } else if (source === "langsmith") {
    rows = input.map((run: any) => run.extra?.metadata ?? run.metadata ?? run);
    label = "LangSmith";
  } else throw Error("Unknown source");
  if (!Array.isArray(rows) || !rows.length) throw Error("No attempts");
  const results = rows.map((row) => {
    if (row.experimentId !== experiment || row.datasetVersion !== dataset)
      throw Error("Experiment or dataset mismatch");
    return keys
      .filter((k) => row[k] != null)
      .map((field) => {
        const v = row[field];
        if (
          typeof v !== "string" &&
          !(field === "pass" && typeof v === "boolean") &&
          !(keys.indexOf(field) >= 4 && typeof v === "number")
        )
          throw Error("Invalid " + field);
        return { field, value: String(v) };
      });
  });
  return {
    ...ingest({ status: "Complete", results }, project, experiment, dataset),
    label,
  };
}
if (import.meta.main) {
  const [source, input, output, project, experiment, dataset] =
    Bun.argv.slice(2);
  if (!dataset || input === output)
    throw Error(
      "Usage: bun providers.ts source input.json output.json project experiment dataset",
    );
  const report = convertSource(
    source,
    await Bun.file(input).json(),
    project,
    experiment,
    dataset,
  );
  await Bun.write(output, JSON.stringify(report, null, 2));
}
