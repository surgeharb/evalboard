# Label 300 tickets

Use the local HTML file or your private team server. Keep one owner for the master JSON. Use approved private storage with version history. Browser drafts are optional recovery copies on this device. They are unencrypted, share the browser origin and can be cleared. The server does not receive label projects.

## Prepare

Open Datasets → Label tasks → Open file. Import a JSON array, JSONL rows, Jira issues export or an existing private snapshot. For a synced dataset, select it first and choose Use selected dataset. Only inputs enter preparation.

```json
[
  {"id":"A1","prompt":"Keep filters after refresh."},
  {"id":"A2","prompt":"Retry a webhook without charging twice."}
]
```

Keep the original request in the private source. Edit the short prompt independently. Preserve constraints and remove solutions, names and identifiers. Jira summaries seed the draft. Check the description for requirements that the summary missed. Exclude ambiguous tasks or give them an Unsure label. Never send raw tickets to an unapproved model.

For AI-assisted selection, use the extraction prompt under Label tasks with redacted input. Keep the original file and check every quote. Human wording wins.

## Calibrate

Start with 30 diverse tickets. Freeze a short rubric. For example, “Small for one local edit. Expert for cross-service changes or irreversible effects. Unsure if context is missing.” Treat this as a judgment to validate with actual runs.

1. Enter your name, select Start review, then Save JSON. Project → Save draft in this browser is optional. Only one browser draft is kept.
2. Share & import → Blank assignment. Review the exported file before sharing through an approved channel. It includes the project, version, instructions, choices and prompt text. It omits original ticket IDs, descriptions outside the prompts, votes and notes.
3. Each person opens the same assignment under Label tasks, chooses a distinct name and labels independently. Number keys 1–9 select a label. Notes save when the label is selected. Save JSON to resume. Send only My votes back.
4. For AI, use Copy AI prompt in batches of 25. Paste the approved model's JSON into Import AI votes. Give each model and prompt revision a distinct name. No model is called automatically.
5. The owner imports ballots and selects Compare. Agreement is matching labels divided by jointly labeled tasks. No overlap shows a dash. Check coverage and inspect disagreements. A low rate may reflect unclear instructions or ambiguous inputs.
6. Accept unanimous requires two human votes and no dissent among submitted votes. Manually resolve disagreements or exclude the task. An AI vote never becomes a reference by itself. A new review reopens affected decisions.
7. Save the private project. Export approved dataset only after resolving all items. Load approved.json via Datasets → Add dataset → Private snapshot.

If guidance changes, save the original project and revise as a new version. Collect a fresh set of votes. Keep related tickets together when separating calibration from held-out evaluation. For the remaining 270, double-label high-risk examples and a random overlap. Track misses by class, not just overall agreement.

## Storage

| File | Access | Purpose |
|---|---|---|
| Original JSONL | Owner | Unmodified source backup |
| label-project.json | Owner | Editable source, rubric, votes and decisions |
| assignment.json | Reviewers | Blank independent task pack |
| votes.json | Reviewer → owner | One person's labels and notes |
| approved.json | Evaluation team | Frozen inputs and human-approved references |

Ballots use a random batch identifier to catch accidental mismatches. Names are self-declared. This is a trusted file exchange, without signatures or real-time multiuser editing. The same reviewer can add missing votes. Conflicting replacements require a new name. Save before closing the page.

Use LangSmith for shared approved datasets if your organization already uses it. Its connector reads into Evals Bench. There is no automatic upload of your labels. Keep JSON as a portable backup and raw traces in their existing system.
