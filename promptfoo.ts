import { validate } from "./build";
export function convert(report: unknown, name: string, label: string) {
  const rows = (report as { results?: { results?: unknown[] } })?.results
    ?.results;
  if (!Array.isArray(rows)) throw Error("Expected Promptfoo results.results");
  return validate({
    title: "Model standings",
    label,
    suites: [
      {
        name,
        method:
          "Promptfoo success flag per test. Group by provider and prompt index. Cost from reported USD.",
        runs: rows.map((row: any) => {
          const model = row.provider?.label || row.provider?.id;
          if (!model || !Number.isInteger(row.promptIdx))
            throw Error("Missing provider or prompt index");
          return {
            task: row.testCase?.description,
            model: model + " · prompt " + row.promptIdx,
            pass: row.success,
            ms: row.latencyMs,
            usd: row.cost,
            tokens: row.response?.tokenUsage?.total,
          };
        }),
      },
    ],
  });
}
if (import.meta.main) {
  const [input, output, name, label] = Bun.argv.slice(2);
  if (!input || !output || !name || !label)
    throw Error("Usage: bun promptfoo.ts report.json board.json suite label");
  await Bun.write(
    output,
    JSON.stringify(convert(await Bun.file(input).json(), name, label), null, 2),
  );
}
