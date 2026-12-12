# Monday pilot

Start at **Datasets → Try an example**. Each pilot uses six invented tasks and illustrative costs. No provider access required.

| Decision | Pilot | What to measure at work |
|---|---|---|
| Which tasks need a stronger model? | Complexity routing | Missed hard tasks, unnecessary upgrades, end-to-end success and cost |
| Which reviewer catches real defects? | PR reviewers | Confirmed defects found, false alarms on clean changes, review time and cost |
| Which skills help coding? | Skills on / off | Paired wins, losses, tests passed, elapsed time and cost per success |

### Task complexity

Pick a mix of routine and hard tasks. Freeze the prompt, allowed tools and budget. Run both candidate models on each task. Label the cheapest model that reliably passes the acceptance checks. Track tasks neither solves separately. Compare the router against always-small and always-expert policies on held-out tasks. Include both routing and execution costs. A correct routing label alone cannot establish that the work succeeded.

### PR review

Freeze the base and head commits. Include clean controls. Use the same context and tools for every reviewer. Have a human judge anonymized findings against known defects and adjudicate novel ones. Deduplicate findings before counting. Track serious misses separately. The sample measures PR-level decisions. Use one case per known defect for recall and one per clean control for false alarms.

### Coding skills

Cross each model with skills off and on. Use clean disposable checkouts of the same commit, fixed tool access, identical tests and the same budget. Alternate execution order and repeat. Keep timeouts and test failures. Record test verdicts as Pass or Fail, never the agent's own assessment. In Results → Compare, select that model's off condition. Inspect new failures even when average pass rate improves.

### Replace the examples

1. Export a private snapshot. Replace cases, outputs and metrics. Keep stable case IDs, unique attempt IDs, distinct variant names and a new dataset version. Remove demo timing and costs if unknown.
2. Open **Datasets → Add dataset → Private snapshot**. Grade offline, then choose Compare or Runs.
3. For real model runs, use an existing harness or a [local program](TEAM.md#local-replay). Never execute generated code on the dashboard host. Run coding tests separately in isolated environments.
4. Review project, variant, evaluator and experiment names before sharing the report. Keep private snapshots inside the company.
