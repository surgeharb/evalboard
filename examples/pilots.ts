import type { Workspace } from "../workspace";
function example(
  name: string,
  rows: string[][],
  variants: [string, string[], number, number][],
): Workspace {
  return {
    format: "evals-bench/1",
    project: name,
    version: "synthetic-v1",
    cases: rows.map(([id, input, expected]) => ({ id, input, expected })),
    experiments: [
      {
        id: "pilot",
        name: "Paired test · synthetic",
        attempts: variants.flatMap(([variant, outputs, ms, usd]) =>
          outputs.map((output, i) => ({
            caseId: rows[i][0],
            id: variant + "-" + i,
            variant,
            output,
            ms: ms + i * 100,
            usd,
            scores: {},
          })),
        ),
      },
    ],
  };
}
export const pilots = {
  routing: example(
    "Complexity routing",
    [
      ["Copy", "Fix a button typo", "Small"],
      ["Time", "Handle DST in recurring reminders", "Expert"],
      ["Layout", "Change a card margin", "Small"],
      ["Migration", "Migrate a live database without downtime", "Expert"],
      ["Docs", "Clarify the install command", "Small"],
      ["Retries", "Reconcile duplicate payment events", "Expert"],
    ],
    [
      ["Always expert", Array(6).fill("Expert"), 100, 0.001],
      [
        "Router A",
        ["Small", "Small", "Small", "Expert", "Small", "Expert"],
        300,
        0.003,
      ],
      [
        "Router B",
        ["Small", "Expert", "Expert", "Expert", "Small", "Expert"],
        420,
        0.005,
      ],
    ],
  ),
  review: example(
    "PR review",
    [
      ["PR 01", "Concurrent retries create duplicate orders", "Flag"],
      ["PR 02", "Rename a local variable only", "Approve"],
      ["PR 03", "A pagination cursor skips the last row", "Flag"],
      ["PR 04", "Add a passing timezone test", "Approve"],
      ["PR 05", "An empty basket crashes checkout", "Flag"],
      ["PR 06", "Update documentation only", "Approve"],
    ],
    [
      [
        "Reviewer A",
        ["Flag", "Flag", "Approve", "Approve", "Flag", "Approve"],
        4100,
        0.04,
      ],
      [
        "Reviewer B",
        ["Flag", "Approve", "Flag", "Approve", "Flag", "Flag"],
        7200,
        0.09,
      ],
      [
        "Reviewer C",
        ["Flag", "Approve", "Approve", "Approve", "Flag", "Approve"],
        2000,
        0.02,
      ],
    ],
  ),
  skills: example(
    "Coding skills",
    [
      ["Retry", "Make a webhook idempotent", "Pass"],
      ["Currency", "Preserve decimal totals", "Pass"],
      ["Timeout", "Cancel a stale request", "Pass"],
      ["Dates", "Handle the leap day", "Pass"],
      ["Form", "Lock submitted answers", "Pass"],
      ["Filter", "Reset pagination on search", "Pass"],
    ],
    [
      [
        "Model A · off",
        ["Fail", "Pass", "Fail", "Pass", "Pass", "Pass"],
        25000,
        0.3,
      ],
      [
        "Model A · on",
        ["Pass", "Pass", "Pass", "Pass", "Pass", "Fail"],
        34000,
        0.41,
      ],
      [
        "Model B · off",
        ["Pass", "Fail", "Pass", "Pass", "Fail", "Pass"],
        22000,
        0.25,
      ],
      [
        "Model B · on",
        ["Pass", "Pass", "Pass", "Pass", "Fail", "Pass"],
        24000,
        0.27,
      ],
    ],
  ),
};
