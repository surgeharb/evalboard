# Evals Bench

[Monday visual plan](docs/monday.html) · [Engine replay](MONDAY.md) · [Label tickets together](LABELING.md)

[Try the three Monday pilots](PILOTS.md) · [Sync datasets and run offline](TEAM.md#datasets-and-experiments)

[Team setup, CloudWatch and migration](TEAM.md) · [Submission server](server.ts)

[Downloadable demo](docs/index.html) · [Agent skill](SKILL.md)

Build a single offline HTML leaderboard from pass/fail trials. Compare quality, cost, latency and tool use. Open a score to inspect failed attempts.

![Synthetic model standings](preview.png)

## Run

Requires Bun. Run `bun install --frozen-lockfile` for the team server.

```sh
bun run build
bun test
```

Open `dist/index.html`. The offline demo compares four fictional prompts across 64 synthetic runs. GitHub links open example commits unrelated to the scores. The team demo retains the 522-run fixture.

The first variant defaults to baseline. Select a variant to filter cases. Local trials accept optional `evidence` with `instruction`, `prompt`, `expected`, `answer`, a JSON object `result`, and a GitHub commit, compare or PR files URL `diff`. Use `note` for failure reasons. HTML and JSON exports include this evidence. Use sanitized data only. Team submissions reject notes and evidence.

## Run an experiment

1. Open **Playground**. Edit the sample cases and freeze a version. Export the dataset to preserve it beyond this session.
2. Enter saved outputs in case order. Choose exact match, substring matching or blind grading. No external model is called.
3. For blind grading, hand the review to a grader. Answers shuffle independently per case. Identities are hidden in the review UI only. Use separate people for submission and review.
4. Open **Trends** to compare compatible reports in load order. Load oldest first. Team history follows submission order. Only score, median latency and mean cost are plotted. Missing measurements stay blank.
5. Use **Connect** for source-specific terminal commands. See [provider requirements](TEAM.md#source-commands).

Datasets and drafts stay in browser memory. Exported experiment reports contain model names, task labels and grades. Inputs, answer keys and outputs stay out of those reports. Review names and labels before sharing.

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

Freeze a reviewed board as required.json before testing future versions. The check requires at least the same number of attempts per suite, model and task. Any observed failure exits nonzero. Run your own harness first. Evals Bench checks the results.

### Promptfoo

```sh
bun promptfoo.ts private/export.json private/current.json "Assistant" "Fixture"
```

Expects results.results with testCase.description, provider label or ID, promptIdx and success. Keep test descriptions unique and prompt order stable. Review imported names before sharing.

### Scoring

Average pass rates by task, then by suite, with equal weights at each level. Missing tasks leave overall scores blank. Coverage uses the union of observed tasks. Use the regression check to catch tasks missing from every model. Time and tokens show medians. USD shows mean cost per attempt. Incomplete metrics display a dash.

### Install as a skill

Clone this repository into your agent's skills directory as `evals-bench`. Ask it to turn an evaluation report into a portable leaderboard. See [SKILL.md](SKILL.md).

### Publish

Upload only the reviewed HTML as index.html to a static host. All embedded data is visible to readers. This repository serves the synthetic demo from docs/ on GitHub Pages. Refresh it with `bun run build && cp dist/index.html docs/index.html`.

## License

[MIT](LICENSE) © 2026 [Serge Harb](https://github.com/surgeharb). Credit welcome, optional when sharing results.

> Built with [Evals Bench](https://github.com/surgeharb/evals-bench) by Serge Harb.
