import { workspace, type Experiment } from "../workspace";
export function fromLangSmith(input: any) {
  const { dataset, examples, projects, runs } = input;
  const groups = new Map<string, Experiment>();
  for (const p of projects)
    groups.set(p.id, { id: p.id, name: p.name, attempts: [] });
  for (const r of runs) {
    const e = groups.get(r.project_id ?? r.session_id);
    if (!e) throw Error("Unknown experiment");
    const scores = Object.fromEntries(
      Object.entries(r.feedback_stats ?? {}).flatMap(([k, v]: [string, any]) =>
        Number.isFinite(v?.avg) ? [[k, v.avg]] : [],
      ),
    );
    e.attempts.push({
      id: r.id,
      caseId: r.reference_example_id,
      variant: e.name,
      output: r.outputs,
      traceId: r.trace_id,
      scores,
      error: Boolean(r.error || r.status === "error"),
      ms: r.latency_seconds == null ? undefined : r.latency_seconds * 1000,
      tokens: r.total_tokens ?? undefined,
      usd: r.total_cost == null ? undefined : Number(r.total_cost),
    });
  }
  return workspace({
    format: "evals-bench/1",
    project: dataset.name,
    version: dataset.version,
    cases: examples.map((x) => ({
      id: x.id,
      input: x.inputs,
      expected: x.outputs,
    })),
    experiments: [...groups.values()],
  });
}
