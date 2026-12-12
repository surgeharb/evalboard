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

Required fields are suite, task, model and pass (true or false). Other projected fields are optional numbers. The converter discards extra fields, including @ptr. Review the report before submission. Runquilt needs no AWS credentials.

## Submission

Set RUNQUILT_TOKEN from a secret manager with at least 32 random bytes encoded as hex. Run `bun run team`. Open http://127.0.0.1:3921, enter the token and load history. Open a v1 file, inspect it and select Submit. Alternatively send a report from CI.

```sh
curl --fail-with-body -H "Authorization: Bearer $RUNQUILT_TOKEN" \
  -H 'Content-Type: application/json' --data-binary @private/report.json \
  http://127.0.0.1:3921/api/v1/reports
```

Use a dedicated trusted host with persistent storage. The listener binds to loopback. For team access put a private HTTPS reverse proxy with company identity controls in front. One token grants read and submit access to every project. Use separate instances for different trust groups. Per-user audit and project permissions are outside this pilot. Never expose it directly to the internet.

- POST /api/v1/reports accepts one v1 report up to 5 MiB. Notes are blocked. Identical retries return 200. Changed content under the same project and experiment returns 409. Use a new experiment ID for each run batch.
- GET /api/v1/reports lists history. GET /api/v1/reports?project=support&experiment=trial-42 returns a report.
- The demo on GitHub Pages opens files locally. It has no submission API. Use a self-hosted copy for company data.

## Migration

Version 1 extends the [board format](README.md#bring-results) with schemaVersion (number 1), project, experimentId and datasetVersion (nonempty strings). Keep task labels stable and bump datasetVersion when inputs or grading change. The same ingest command upgrades unversioned board JSON. Unknown versions fail closed. Review and remove legacy notes before submission.

Export JSON from the browser or enumerate history and download each report. Replay reports into a new service and compare IDs, scores and run counts. Retain the original store until verified. For a full restore including timestamps, back up private/reports.sqlite with the server stopped. Set RUNQUILT_DB to select another database file.
