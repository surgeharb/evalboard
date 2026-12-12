import { Client } from "langsmith";
import { fromLangSmith } from "./langsmith";
type Reader = Pick<
  Client,
  "listDatasets" | "listProjects" | "listExamples" | "runs"
>;
export function connector(client: Reader, allowed: string[] = []) {
  async function catalog() {
    const datasets = [];
    for await (const d of client.listDatasets()) {
      if (!allowed.length || allowed.includes(d.id))
        datasets.push({ id: d.id, name: d.name });
    }
    return datasets;
  }
  async function pull(id: string) {
    const dataset = (await catalog()).find((d) => d.id === id);
    if (!dataset) throw Error("Unknown dataset");
    const projects = [];
    for await (const p of client.listProjects({
      referenceDatasetId: id,
      includeStats: false,
    }))
      projects.push(p);
    const runs = [];
    if (projects.length)
      for await (const r of client.runs.query({
        reference_dataset_id: id,
        is_root: true,
        selects: [
          "ID",
          "REFERENCE_EXAMPLE_ID",
          "PROJECT_ID",
          "TRACE_ID",
          "OUTPUTS",
          "FEEDBACK_STATS",
          "STATUS",
          "LATENCY_SECONDS",
          "TOTAL_COST",
          "TOTAL_TOKENS",
        ],
      }))
        runs.push(r);
    const versions = new Map<string, typeof projects>([["", []]]);
    for (const p of projects) {
      const v = p.extra?.metadata?.dataset_version ?? "";
      if (typeof v !== "string") throw Error("Invalid dataset version");
      if (!versions.has(v)) versions.set(v, []);
      versions.get(v)!.push(p);
    }
    const snapshots = [];
    for (const [rev, group] of versions) {
      const examples = [];
      for await (const x of client.listExamples({
        datasetId: id,
        asOf: rev || undefined,
        includeAttachments: false,
        inlineS3Urls: false,
      }))
        examples.push(x);
      if (!examples.length && !group.length) continue;
      const version =
        rev ||
        examples
          .map((x) => x.modified_at ?? x.created_at)
          .sort()
          .at(-1);
      const ids = new Set(group.map((p) => p.id));
      const bundle = fromLangSmith({
        dataset: { ...dataset, version },
        examples,
        projects: group,
        runs: runs.filter((r) => ids.has(r.project_id)),
      });
      const same = snapshots.find((s) => s.version === version);
      if (same) same.experiments.push(...bundle.experiments);
      else snapshots.push(bundle);
    }
    if (!snapshots.length) throw Error("No cases");
    return snapshots;
  }
  return { catalog, pull };
}
export function configuredSource() {
  const key = process.env.LANGSMITH_API_KEY;
  if (!key) return;
  return connector(
    new Client({
      apiKey: key,
      workspaceId: process.env.LANGSMITH_WORKSPACE_ID,
    }),
    process.env.EVALS_BENCH_DATASETS?.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}
