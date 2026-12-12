# Monday · Benchmark the whole engine

**Decision** — Can the candidate replace the current engine without missing more serious defects?

## First hour

| Time | Action | Deliverable |
|---|---|---|
| 0–10 min | Pick 10 historical PRs with known bugs and 10 clean controls. Include routine and complex changes. | Frozen requests, base and head commit SHAs |
| 10–25 min | Two people independently label the same tasks. Run the same rubric through AI separately. | Disagreements, revised instructions, approved references |
| 25–45 min | Start the existing Docker harness on two cases first. Then queue the full set against both variants. | Paired outputs, test verdicts, traces, total time and cost |
| 45–60 min | Inspect available results and every serious miss. | Continue testing, revise or stop |

This is a smoke test. A balanced sample cannot estimate production savings. Use the actual traffic mix and held-out tickets before making a rollout decision.

## Choose the question

| Question | Hold fixed | Change |
|---|---|---|
| Did the full system improve? | PR state, request, tool fixtures, budget, rubric | Engine release |
| Is the reviewer better? | All engine steps and review context | Reviewer prompt or model, one at a time |
| Is routing worth it? | Requests, downstream tools and acceptance tests | Always-small, always-expert, router |
| Do skills help? | Model, tool access, checkout, tests and budget | Skill off vs on |

Use a fresh disposable checkout per attempt. Pin the PR base and head separately from the engine revision. Keep a private run manifest with the container digest, dependency lock, model snapshot, prompt and skill revisions, tool responses, permissions, time and budget. Exclude future comments, fixes and reference answers from the engine. Disable production writes. Replay sanitized dependencies. Treat PR code as untrusted and isolate execution from company secrets and production systems.

## Three approaches

1. **Recorded replay** for reproducible debugging. Replay fixed model and tool responses. This tests orchestration only.
2. **Fresh inference on historical inputs** for model or skill decisions. Run the whole engine in Docker with a new model call and frozen external state. Alternate order. Repeat close comparisons, starting with three paired attempts. If the original model is unavailable, label the test as a reconstruction.
3. **Shadow evaluation** after the offline checks. Sample current requests, suppress candidate side effects, compare against real outcomes. Keep production and replay results separate.

## Score the outcome

Use independent acceptance tests and blinded human review. Keep step traces for root cause analysis. Never use the original response as automatic ground truth.

- Routing — hard tasks sent to an inadequate model, final task success and total spend across all model and tool calls.
- Reviews — confirmed defects found out of known defects, severe misses, false flags on clean PRs and reviewer minutes. Deduplicate findings by defect. The included sample only checks PR-level decisions.
- Coding — tests passing, paired wins / losses / ties, regressions, p95 completion time and total spend divided by successful tasks.

Count engine timeouts and errors as failures. Keep missing or broken fixtures separate and rerun both sides. Report sample size and repeats. Agree on release limits before testing.

## Try it locally

From the repository root with Bun installed, use the synthetic fixture first.

```sh
mkdir -p private
bun engine.ts examples/engine.json private/replay.json
bun offline.ts grade private/replay.json private/summary.json 0 score:accepted pilot-1 1
```

Open private/summary.json under Results → Report files. Choose Offline → Compare. Or open private/replay.json under Datasets → Add dataset → Private snapshot, choose Score · accepted and set the threshold to 1.

Have the company harness emit the same JSON shape as examples/engine.json. Use one target per configuration, one row per case, target and repeat. The converter checks declared commit and fixture matches, complete coverage and duplicate attempts. It cannot verify what Docker actually ran. Preserve the runner logs. Change the dataset version when requests, fixtures or grading rules change.

Keep Docker orchestration in your existing harness. The dashboard's local target is a short JSON-in, JSON-out program with a 30-second timeout. It is unsuitable for long PR checkouts or executing untrusted code.
