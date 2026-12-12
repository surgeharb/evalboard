import { workspace, type Workspace } from "./workspace";
import { readFileSync } from "node:fs";

type Target = {
  variant: string;
  engine: string;
  model: string;
  skills: string;
};
type Replay = {
  project: string;
  version: string;
  rubric: string;
  targets: Target[];
  repeats: number;
  cases: {
    id: string;
    request: unknown;
    baseSha: string;
    headSha: string;
    fixture: string;
  }[];
  runs: {
    caseId: string;
    variant: string;
    repeat: number;
    baseSha: string;
    headSha: string;
    fixture: string;
    status: "complete" | "timeout" | "error";
    output?: unknown;
    traceId?: string;
    ms: number;
    usd?: number;
    scores: Record<string, number>;
  }[];
};
export function engineSnapshot(plan: Replay): Workspace {
  const valid = (x: unknown) => typeof x === "string" && x.trim().length > 0;
  if (
    !valid(plan.rubric) ||
    plan.targets.length < 2 ||
    new Set(plan.targets.map((t) => t.variant)).size !== plan.targets.length ||
    plan.targets.some(
      (t) => ![t.engine, t.model, t.skills, t.variant].every(valid),
    ) ||
    !Number.isSafeInteger(plan.repeats) ||
    plan.repeats < 1
  )
    throw Error("Provide rubric, distinct pinned targets and repeat count");
  const byId = new Map(plan.cases.map((c) => [c.id, c]));
  for (const c of plan.cases) {
    if (
      ![c.baseSha, c.headSha].every((s) => /^[0-9a-f]{40}$/i.test(s)) ||
      !valid(c.fixture) ||
      c.request == null
    )
      throw Error("Pin both PR commits, request and fixture");
  }
  const attempts = plan.runs.map((r) => {
    const c = byId.get(r.caseId);
    if (
      !c ||
      c.baseSha !== r.baseSha ||
      c.headSha !== r.headSha ||
      c.fixture !== r.fixture
    )
      throw Error("Mismatched replay context");
    if (
      !plan.targets.some((t) => t.variant === r.variant) ||
      !Number.isSafeInteger(r.repeat) ||
      r.repeat < 1 ||
      r.repeat > plan.repeats
    )
      throw Error("Invalid target or repeat");
    if (
      !["complete", "timeout", "error"].includes(r.status) ||
      !Number.isFinite(r.ms) ||
      (r.status === "complete" &&
        (r.output == null || ![0, 1].includes(r.scores?.accepted)))
    )
      throw Error("Missing outcome or binary acceptance score");
    return {
      id: JSON.stringify([r.caseId, r.variant, r.repeat]),
      caseId: r.caseId,
      variant: r.variant,
      traceId: r.traceId,
      output: r.output,
      scores: r.scores ?? {},
      error: r.status !== "complete",
      ms: r.ms,
      usd: r.usd,
    };
  });
  if (
    attempts.length !==
    plan.cases.length * plan.targets.length * plan.repeats
  )
    throw Error("Missing or extra attempts");
  return workspace({
    format: "evals-bench/1",
    project: plan.project,
    version: plan.version,
    cases: plan.cases.map(({ id, ...input }) => ({ id, input })),
    experiments: [{ id: "paired", name: plan.rubric, attempts }],
  });
}
if (import.meta.main) {
  const [src, dest] = Bun.argv.slice(2);
  if (!dest || src === dest)
    throw Error("Usage: bun engine.ts paired.json private/snapshot.json");
  await Bun.write(
    dest,
    JSON.stringify(
      engineSnapshot(JSON.parse(readFileSync(src, "utf8"))),
      null,
      2,
    ),
  );
}
