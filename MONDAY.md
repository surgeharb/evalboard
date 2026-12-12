# Monday · Benchmark the whole engine

**Decision** — Can the candidate replace the current engine without missing more serious defects?

[Visual plan](https://surgeharb.github.io/evalboard/monday.html)

## First hour

| Time | Action |
|---|---|
| 0–10 min | Shortlist 20 PRs. In each era (before team AI adoption, 2026), aim for five suspected defects and five potentially clean changes. Mix sizes. Record authoring and reviewer AI use separately when known. |
| 10–25 min | Calibrate on two PRs. Two humans inspect the frozen diff independently. Collect a separate AI vote. Resolve disagreements before labeling the rest. |
| 25–45 min | Replay both approved cases on both engines. Check commit IDs, grading and failures. |
| 45–60 min | Compare four outputs privately. Assign the remaining 18 and record rubric changes. |

## Build the reference set

Freeze the base and review-time head before any fix. Keep a private evidence file keyed by case ID and defect ID. Record location, trigger, impact, severity and supporting test or fix. Historical comments are leads. Verify the behavior independently. Exclude style preferences. Mark “clean” only after inspection finds no material issue. Exclude unresolved cases and track replacements.

Use Label tasks for PR decisions (defect / clean / unsure). Share a blank assignment with a neutral case ID and separate access to the frozen diff. Keep votes hidden until both humans finish. Resolve with evidence. AI votes never break ties. Grade equivalent findings by behavior and impact, regardless of phrasing. Verify novel findings blind and rescore both engines against any revised reference.

After 20, calibrate on 60. For a 300-PR study, reserve unseen cases before tuning. Include a random recent sample for real-world estimates and report the balanced historical challenge separately. Size the final study around the smallest useful difference and observed paired disagreements. Report uncertainty and counts.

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
