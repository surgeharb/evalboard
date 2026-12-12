---
name: evals-bench
description: Turn benchmark results, Promptfoo exports or manual pass/fail trials into an offline interactive leaderboard. Check recurring tasks for regressions and prepare reviewed public reports.
---

Use Bun. Resolve scripts from this skill directory and use absolute paths for input and output.

1. Identify the measured task set, variant, method, repeat count, and source. Separate synthetic fixtures from live observations. Never invent outcomes or infer a pass from a missing result.
2. Convert Promptfoo with `bun promptfoo.ts report.json board.json "Suite" "Source and date"`, or map inputs to the Board type in build.ts. Keep only reviewed labels, metrics and short notes. Use distinct model labels for different settings. Omit unknown metrics.
3. For regression checks run `bun check.ts required.json board.json` against a frozen expected board. Report missing attempts and failures. Never regenerate expectations from the candidate.
4. Run `bun build.ts board.json report.html`. Open the output and check counts, filters, failure rows and costs against source. Return the HTML and summarize limitations.
5. Keep reports local unless publication is requested. Every embedded field is readable. Review labels and notes. For a static host publish only the reviewed HTML as index.html. For provider hosting use the available publishing integration and verify the resulting URL. Never claim publication based on a local file.

For CloudWatch or legacy JSON, use `bun ingest.ts input.json output.json project experiment dataset`. Follow [team setup](TEAM.md). Compare only compatible datasets. Keep company reports on a trusted host. Submit only when requested.

For datasets, traces or offline targets use [workspace instructions](TEAM.md#datasets-and-experiments). Keep snapshots private. Publish only reviewed grades. For task routing, PR review and paired coding trials see [pilots](PILOTS.md).

For human and AI labeling use [the labeling guide](LABELING.md). For historical PR replay use [the engine plan](MONDAY.md). Keep full snapshots, sources and ballots private.
