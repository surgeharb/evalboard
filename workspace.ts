export type Case = { id: string; input: unknown; expected?: unknown };
export type Attempt = {
  id: string;
  caseId: string;
  variant: string;
  output?: unknown;
  traceId?: string;
  scores: Record<string, number>;
  ms?: number;
  usd?: number;
  tokens?: number;
  error?: boolean;
};
export type Experiment = { id: string; name: string; attempts: Attempt[] };
export type Workspace = {
  format: "evals-bench/1";
  project: string;
  version: string;
  cases: Case[];
  experiments: Experiment[];
};

export function asText(value: unknown): string {
  if (value == null) throw Error("Missing answer");
  if (typeof value === "string") return value;
  if (
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1
  )
    return asText(Object.values(value)[0]);
  return JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
}
function text(x: unknown) {
  if (typeof x !== "string" || !x.trim()) throw Error("Missing identifier");
}
function ids(rows: { id: string }[]) {
  if (!Array.isArray(rows)) throw Error("Expected array");
  const seen = new Set<string>();
  for (const r of rows) {
    text(r.id);
    if (seen.has(r.id)) throw Error("Duplicate identifier");
    seen.add(r.id);
  }
  return seen;
}
export function workspace(w: Workspace) {
  if (w.format !== "evals-bench/1") throw Error("Unsupported workspace format");
  text(w.project);
  text(w.version);
  const cases = ids(w.cases);
  if (!cases.size || w.cases.some((c) => c.input == null))
    throw Error("Every case needs an input");
  ids(w.experiments);
  for (const e of w.experiments) {
    text(e.name);
    ids(e.attempts);
    for (const a of e.attempts) {
      if (!cases.has(a.caseId))
        throw Error("Attempt references an unknown case");
      text(a.variant);
      if (
        !a.scores ||
        typeof a.scores !== "object" ||
        Array.isArray(a.scores) ||
        !Object.values(a.scores).every(Number.isFinite)
      )
        throw Error("Invalid scores");
      if (a.error !== undefined && typeof a.error !== "boolean")
        throw Error("Invalid error flag");
      if (a.traceId !== undefined) text(a.traceId);
      for (const n of [a.ms, a.usd, a.tokens])
        if (n !== undefined && (!Number.isFinite(n) || n < 0))
          throw Error("Invalid metrics");
      if (a.tokens !== undefined && !Number.isSafeInteger(a.tokens))
        throw Error("Invalid tokens");
    }
  }
  return w;
}
export function grade(
  w: Workspace,
  index: number,
  rule: string,
  threshold: number,
  id: string,
) {
  workspace(w);
  text(id);
  const exp = w.experiments[index];
  if (!exp?.attempts.length) throw Error("No attempts to grade");
  const refs = new Map(w.cases.map((c) => [c.id, c.expected]));
  const aliases = new Map(
    [...refs.keys()].sort().map((key, i) => [key, "Case " + (i + 1)]),
  );
  const score = rule.startsWith("score:");
  if (score && !Number.isFinite(threshold))
    throw Error("Provide a score threshold");
  if (!score && !["Exact match", "Contains"].includes(rule))
    throw Error("Unknown rule");
  const method = score ? rule.slice(6) + " ≥ " + threshold : rule;
  const runs = exp.attempts.map((a) => {
    let pass = false;
    if (!a.error) {
      if (score) {
        const n = a.scores[rule.slice(6)];
        if (!Number.isFinite(n))
          throw Error("Missing score on one or more attempts");
        pass = n >= threshold;
      } else {
        const ref = asText(refs.get(a.caseId)).trim();
        if (!ref) throw Error("Empty reference answer");
        const out = asText(a.output).trim();
        pass = rule === "Exact match" ? out === ref : out.includes(ref);
      }
    }
    return {
      task: aliases.get(a.caseId)!,
      model: a.variant,
      pass,
      ...(a.ms != null ? { ms: a.ms } : {}),
      ...(a.usd != null ? { usd: a.usd } : {}),
      ...(a.tokens != null ? { tokens: a.tokens } : {}),
    };
  });
  return {
    schemaVersion: 1 as const,
    project: w.project,
    datasetVersion: w.version,
    experimentId: id,
    title: "Experiment results",
    label: method,
    suites: [{ name: "Offline", method, runs }],
  };
}
