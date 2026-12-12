# Runquilt

[Team setup, CloudWatch and migration](TEAM.md) · [Submission server](server.ts)

[Interactive demo](https://surgeharb.github.io/evalboard/) · [Agent skill](SKILL.md)

Build a single offline HTML leaderboard from pass/fail trials. Compare quality, cost, latency and tool use. Open a score to inspect failed attempts.

![Synthetic model standings](preview.png)

## Run

Requires Bun. No package installation.

```sh
bun run build
bun test
```

Open `dist/index.html`. The demo generates 522 fictional runs across Danbot, Layali Beirut, tool use and interactive UI. All examples are synthetic. No external requests or model calls.

## Bring results

Save as `private/current.json`.

```json
{
  "title": "Model standings",
  "label": "Offline fixture",
  "suites": [{
    "name": "Assistant",
    "method": "Verify a two-turn quiz with a fixed answer key.",
    "runs": [{
      "model": "Candidate A",
      "task": "Grade a quiz",
      "pass": true,
      "ms": 1250,
      "usd": 0.003,
      "tokens": 850,
      "tools": 1,
      "approvals": 0,
      "note": "Previous answers locked"
    }]
  }]
}
```

Only model, task and pass are required per attempt. Repeat rows for repeated trials. Use unique suite names and stable task names. Include effort and service tier in the model label. Omit unknown metrics.

```sh
bun build.ts private/current.json private/report.html
bun check.ts private/required.json private/current.json
```

Freeze a reviewed board as required.json before testing future versions. The check requires at least the same number of attempts per suite, model and task. Any observed failure exits nonzero. Run your own harness first. Runquilt checks the results.

### Promptfoo

```sh
bun promptfoo.ts private/export.json private/current.json "Assistant" "Fixture"
```

Expects results.results with testCase.description, provider label or ID, promptIdx and success. Keep test descriptions unique and prompt order stable. Review imported names before sharing.

### Scoring

Average pass rates by task, then by suite, with equal weights at each level. Missing tasks leave overall scores blank. Coverage uses the union of observed tasks. Use the regression check to catch tasks missing from every model. Time and tokens show medians. USD shows mean cost per attempt. Incomplete metrics display a dash.

### Install as a skill

Clone this repository into your agent's skills directory as `runquilt`. Ask it to turn an evaluation report into a portable leaderboard. See [SKILL.md](SKILL.md).

### Publish

Upload only the reviewed HTML as index.html to a static host. All embedded data is visible to readers. This repository serves the synthetic demo from docs/ on GitHub Pages. Refresh it with `bun run build && cp dist/index.html docs/index.html`.
