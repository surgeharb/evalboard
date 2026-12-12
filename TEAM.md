# Private team pilot

Keep datasets and raw traces in your existing environment. Each runner grades a fixed dataset and submits a versioned result. The server stores results only. Compare tools by giving each configuration a distinct model label in the same suite.

## CloudWatch Logs Insights

Emit one structured JSON event per graded attempt. Include an experiment identifier and a fixed dataset version. Only use approved public aliases for suite, task and model. Keep prompts, trace IDs, replies and customer values out of these labels.

```text
fields suite, task, model, pass, ms, usd, tokens, tools, approvals
| filter eventType = "eval_result" and experimentId = "trial-42" and datasetVersion = "faq-3"
| limit 10000
```

Save the complete [GetQueryResults](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_GetQueryResults.html) JSON inside your AWS environment. One page only. Check expected attempt counts independently. Raw spans need a grader first.

```sh
mkdir -p private
aws logs get-query-results --query-id "$QUERY_ID" --output json > private/query.json
bun ingest.ts private/query.json private/report.json support trial-42 faq-3
```

Required fields are suite, task, model and pass (true or false). Other projected fields are optional numbers. The converter discards extra fields, including @ptr. Review the report before submission. Evals Bench needs no AWS credentials.

## Submission

Set EVALS_BENCH_TOKEN from a secret manager with at least 32 random bytes encoded as hex. Run `bun run team`. Open http://127.0.0.1:3921, enter the token and load history. Open a v1 file, inspect it and select Submit. Alternatively send a report from CI.

```sh
curl --fail-with-body -H "Authorization: Bearer $EVALS_BENCH_TOKEN" \
  -H 'Content-Type: application/json' --data-binary @private/report.json \
  http://127.0.0.1:3921/api/v1/reports
```

Use a dedicated trusted host with persistent storage. The listener binds to loopback. For team access put a private HTTPS reverse proxy with company identity controls in front. One token grants read and submit access to every project. Use separate instances for different trust groups. Per-user audit and project permissions are outside this pilot. Never expose it directly to the internet.

- POST /api/v1/reports accepts one v1 report up to 5 MiB. Notes are blocked. Identical retries return 200. Changed content under the same project and experiment returns 409. Use a new experiment ID for each run batch.
- GET /api/v1/reports lists history. GET /api/v1/reports?project=support&experiment=trial-42 returns a report.
- The demo on GitHub Pages opens files locally. It has no submission API. Use a self-hosted copy for company data.

## Migration

Version 1 extends the [board format](README.md#bring-results) with schemaVersion (number 1), project, experimentId and datasetVersion (nonempty strings). Keep task labels stable and bump datasetVersion when inputs or grading change. The same ingest command upgrades unversioned board JSON. Unknown versions fail closed. Review and remove legacy notes before submission.

Export JSON from the browser or enumerate history and download each report. Replay reports into a new service and compare IDs, scores and run counts. Retain the original store until verified. For a full restore including timestamps, back up private/reports.sqlite with the server stopped. Set EVALS_BENCH_DB to select another database file.

## Source commands

Open **Connect** to generate commands. Run them in a private checkout. The browser never needs provider keys. Use a clean output directory and review generated labels before sharing. Only import graded events scoped to one experiment and dataset.

| Source | Input |
|---|---|
| [CloudWatch Omni](https://docs.aws.amazon.com/cli/latest/reference/cloudwatchomni/get-telemetry-query-results.html) | Completed telemetry query with named fields in rows. Verify support with `aws cloudwatchomni help`. |
| [Logs Insights](https://docs.aws.amazon.com/cli/latest/reference/logs/get-query-results.html) | Completed query using the filters above. |
| [LangSmith](https://docs.langchain.com/langsmith/export-traces) | Local JSON array of graded root runs. Use extra.metadata, metadata or flat attempt fields. |
| [PostHog](https://posthog.com/docs/sql) | Query-read access to eval_result events. Split large experiments before reaching 10,000 rows. |

Omni, LangSmith and PostHog require experimentId and datasetVersion in each attempt. Use booleans or lowercase true/false strings for pass. Use the existing Logs Insights field names for all remaining columns. Missing grades fail validation. Raw traces alone cannot establish correctness.

The legacy RUNQUILT_TOKEN and RUNQUILT_DB environment variables remain supported. New variable names take precedence. Existing v1 reports and database files work unchanged.

## Datasets and experiments

The private workspace format is `evals-bench/1`. Its [contract](workspace.ts) holds cases, experiments, attempts, optional trace references, measured metrics and named numeric scores. Source adapters live under [connectors](connectors). The grader consumes only the workspace. Version 1 dashboard reports remain compatible. Private snapshots contain source data. The team report API stores graded summaries only.

### LangSmith

Run `bun install --frozen-lockfile`. Supply LANGSMITH_API_KEY through the server environment and optionally LANGSMITH_WORKSPACE_ID. Set EVALS_BENCH_DATASETS to a comma-separated allowlist of dataset IDs. Without a restriction every team-token holder can read every dataset accessible to that key. Use a scoped key and a dedicated trusted instance.

Start `bun run team`. Enter the token under Team. Choose Datasets → Add dataset → LangSmith sync → List datasets. Select a dataset and Sync now. Optional refresh repeats every 15 minutes while Datasets stays open. It stops on navigation. Export private snapshots before closing.

Sync reads examples and associated root experiment runs through the LangSmith SDK. Each project becomes a variant. Recorded dataset versions load separately. Missing version metadata uses current examples. Numeric feedback averages become score choices. Inspect coverage before comparing. Empty projects have no grade. Missing references fail validation. For manual import use a JSON object with dataset {name, version}, examples, projects and runs as in [the adapter](connectors/langsmith.ts).

### CloudWatch Omni

Export one projected row per attempt, as in [the example](examples/omni.json). Required fields are traceId or attemptId, model and input. For repeated attempts use distinct attempt IDs. Include caseId for matching, expected and output for regrading, or evaluator and score for a threshold. A score passes at or above the threshold. Aggregate spans and choose an evaluator before export. Raw spans have no automatic correctness label.

Choose Datasets → Add dataset → CloudWatch Omni. For existing cases check Join by case ID. The caseId must equal the selected case identifier. Omit repeated input and expected fields or match the existing values. A standalone trace may use traceId as the case ID. Keep inputs and trace identifiers private.

### Local replay

```sh
mkdir -p private
bun offline.ts omni examples/omni.json private/base.json math v1
bun offline.ts run private/base.json private/replayed.json candidate bun examples/runner.ts
bun offline.ts grade private/replayed.json private/graded.json 1 'Exact match' trial-1
bun offline.ts grade private/base.json private/online.json 0 score:quality trial-2 0.8
```

Indices start at zero. Each replay appends an experiment. A trusted executable receives one JSON line with input on stdin and returns JSON with output on stdout. No answer key or provider keys are passed. The child inherits PATH and locale only. It runs with the host's filesystem and network permissions. Use an isolated host and a trusted program that treats inputs only as data. Each case has a 30-second timeout. A process error aborts the batch.

To enable Run local target for all team-token holders, set the server environment before starting it.

```sh
export EVALS_BENCH_RUNNER='["bun","examples/runner.ts"]'
bun run team
```

This demonstration target accepts arithmetic inputs only. The server accepts one batch of up to 100 cases at a time. Browser users cannot provide the command. Leave the runner unset on a read-only deployment. Exact matching trims text and unwraps single-field answer objects. Use saved scores for other rubrics. Only observed attempts enter the report.
