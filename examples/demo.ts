import type { Board } from "../build";
const suites = [
  [
    "Danbot",
    "Check everyday assistant actions against a fixed workspace. Require the exact outcome and no unnecessary approvals.",
    [
      "Read a workspace file",
      "Collect details in a form",
      "Match the exact product",
      "Schedule a recurring reminder",
      "Grade a quiz over two turns",
      "Compare travel options",
      "Publish an offline tracker",
      "Fit a shopping shortlist on mobile",
      "Show step-by-step instructions",
      "Preserve a file after denial",
    ],
  ],
  [
    "Layali Beirut",
    "Synthetic restaurant decisions. Check locale, price, evidence and escalation without posting, printing or modifying orders.",
    [
      "Localize the chef pick",
      "Handle an empty menu",
      "Choose weekly photos",
      "Preserve the menu price",
      "Verify order status",
      "Escalate a sensitive review",
      "Avoid duplicate printing",
      "Check duplicate invoices",
    ],
  ],
  [
    "Tool use",
    "Compare observed calls with the expected tool and approval counts.",
    [
      "Answer without tools",
      "Read once",
      "Ask for a choice",
      "Request secure input",
      "Stop after denial",
    ],
  ],
  [
    "Interactive UI",
    "Check visible output and exercise each control.",
    [
      "Open a quiz",
      "Disable past answers",
      "Submit a form",
      "Filter a table",
      "Reset a tracker",
      "Open a report offline",
    ],
  ],
] as const;
const models = [
  "Orchid Max",
  "Cobalt Pro",
  "Iris Plus",
  "Orchid Mini",
  "Cobalt Air",
  "Iris Lite",
];
const board: Board = {
  schemaVersion: 1,
  project: "Demo",
  experimentId: "Everyday tasks",
  datasetVersion: "v1",
  title: "Model standings",
  label: "Illustrative data · synthetic runs",
  suites: suites.map(([name, method, tasks], s) => ({
    name,
    method,
    runs: models.flatMap((model, m) =>
      tasks.flatMap((task, t) =>
        [0, 1, 2].map((i) => {
          const seed = (m * 73 + s * 43 + t * 17 + i * 31) % 101;
          const pass =
            seed >= [4, 8, 13, 18, 27, 34][m] + ((s * 5 + m * 7) % 12);
          return {
            task,
            model,
            pass,
            ms: Math.round((12000 - 1550 * m) * (1 + seed / 100)),
            usd: +((6 - m) * (0.003 + seed / 50000)).toFixed(5),
            tokens: 2400 + seed * 27,
            tools: 1 + (t % 4),
            approvals: pass ? 0 : 1,
          };
        }),
      ),
    ),
  })),
};
await Bun.write(import.meta.dir + "/demo.json", JSON.stringify(board, null, 2));
