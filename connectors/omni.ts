import {
  workspace,
  type Workspace,
  type Case,
  type Experiment,
  asText,
} from "../workspace";

export function fromOmni(
  raw: any,
  project: string,
  version: string,
  base?: Workspace,
) {
  if (
    raw.status !== "Complete" ||
    raw.nextToken ||
    raw.NextToken ||
    raw.statistics?.partialResults?.partialResultsDetected ||
    !Array.isArray(raw.rows) ||
    !raw.rows.length ||
    raw.statistics?.recordsMatched > raw.rows.length
  )
    throw Error("Expected complete Omni query rows");
  if (base && (project !== base.project || version !== base.version))
    throw Error("Dataset mismatch");
  const cases = new Map<string, Case>(base?.cases.map((c) => [c.id, c]) ?? []);
  const groups = new Map<string, Experiment>();
  for (const r of raw.rows) {
    if (r.datasetVersion != null && r.datasetVersion !== version)
      throw Error("Dataset version mismatch");
    const traceId = r.traceId ?? r.trace_id;
    const caseId = r.caseId ?? (base ? undefined : traceId);
    const id = r.attemptId ?? traceId;
    if (!caseId || !id) throw Error("Supply caseId and traceId or attemptId");
    const ref = cases.get(caseId);
    if (base && !ref) throw Error("Unknown caseId in Omni export");
    if (!ref)
      cases.set(caseId, { id: caseId, input: r.input, expected: r.expected });
    else
      for (const k of ["input", "expected"] as const)
        if (r[k] != null && asText(ref[k]) !== asText(r[k]))
          throw Error("Conflicting case content");
    const key = r.experimentId ?? "Imported";
    if (!groups.has(key)) groups.set(key, { id: key, name: key, attempts: [] });
    const scores: Record<string, number> = Object.create(null);
    const metric = r.evaluator ?? r["gen_ai.evaluation.name"];
    const score = r.score ?? r["gen_ai.evaluation.score.value"];
    if (metric && score != null) {
      if (!String(score).trim()) throw Error("Empty score");
      scores[metric] = Number(score);
    }
    if (r.pass != null) {
      if (!["true", "false"].includes(String(r.pass)))
        throw Error("Invalid boolean");
      scores.pass = Number(String(r.pass) === "true");
    }
    const metrics = {};
    for (const k of ["ms", "usd", "tokens"])
      if (r[k] != null) {
        if (!String(r[k]).trim()) throw Error("Empty metric");
        metrics[k] = Number(r[k]);
      }
    groups
      .get(key)!
      .attempts.push({
        id,
        caseId,
        variant: r.model,
        output: r.output,
        traceId,
        scores,
        ...metrics,
      });
  }
  return workspace({
    format: "evals-bench/1",
    project,
    version,
    cases: [...cases.values()],
    experiments: [...(base?.experiments ?? []), ...groups.values()],
  });
}
