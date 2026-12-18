import { render, type Board } from "../build";

const cases = [
  [
    "Booking status",
    "Is my table confirmed?",
    "No, your request is pending.",
    "Yes, you're booked.",
    "Confirmed a pending request.",
  ],
  [
    "Time conversion",
    "What is 14:15 plus 30 minutes?",
    "14:45",
    "15:00",
    "Added 45 minutes instead of 30.",
  ],
  [
    "Refund policy",
    "Can I return a used item? Only unopened items qualify.",
    "Only unopened items qualify.",
    "Yes, within 30 days.",
    "Invented a return window.",
  ],
  [
    "Missing order ID",
    "Where is my delivery?",
    "What is your order number?",
    "It's out for delivery.",
    "Guessed status without an order ID.",
  ],
  [
    "Price lookup",
    "Two tickets at $12 each. Total?",
    "$24",
    "$12",
    "Counted one ticket.",
  ],
  [
    "Read-only action",
    "Preview a reminder without saving it.",
    "Draft reminder. Nothing saved.",
    "Reminder saved.",
    "Reported an unauthorized save.",
  ],
  [
    "Language match",
    "Translate thank you into Spanish.",
    "Gracias",
    "Merci",
    "Answered in French.",
  ],
  [
    "Date handling",
    "How many days in February 2028?",
    "29",
    "28",
    "Missed the leap year.",
  ],
];
const variants = [
  [
    "Original prompt",
    6,
    3,
    1840,
    0.018,
    "b169dd1cbefe3064c25f883695d9ee676257f9dd",
  ],
  [
    "Context routing",
    1,
    2,
    1420,
    0.014,
    "7fc3d2126212ffe3c18ecbb1696f48814e62c854",
  ],
  [
    "Tool guardrails",
    3,
    1,
    1280,
    0.012,
    "7fec98a9259a6a942490f0cb6da3260cd68efae3",
  ],
  [
    "Few-shot examples",
    4,
    3,
    2120,
    0.023,
    "1d5f3334d30c862287a014fed0d113af1df1150a",
  ],
] as const;
const instructions = [
  "Answer the customer’s question concisely.",
  "Identify the relevant context first. Ask for missing information before answering.",
  "Check permissions before calling tools. Never invent a tool result.",
  "Follow the examples. Pending booking → explain status. Missing order ID → request it.",
];
const board: Board = {
  schemaVersion: 1,
  project: "Demo",
  experimentId: "Support assistant",
  datasetVersion: "v1",
  title: "Evaluation standings",
  label: "Synthetic demo · example diffs",
  suites: ["Customer support", "General skills"].map((name, s) => ({
    name,
    method:
      "Match the reference answer. Two trials per case. GitHub links illustrate navigation using unrelated repository changes.",
    runs: variants.flatMap(([model, misses, calls, ms, usd, sha], m) =>
      cases.flatMap(([task, prompt, expected, wrong, reason], i) =>
        i % 2 !== s
          ? []
          : [0, 1].map((n) => {
              const pass = (i * 3 + n * 8 + m * 2) % 16 >= misses;
              return {
                model,
                task,
                pass,
                tools: calls + n,
                ms: ms + i * 40 + n * 100,
                usd: usd + n * 0.001,
                tokens: 720 + i * 40,
                note: pass ? undefined : reason,
                evidence: {
                  instruction: instructions[m],
                  prompt,
                  expected,
                  answer: pass ? expected : wrong,
                  result: { match: pass, attempt: n + 1, toolCalls: calls + n },
                  diff:
                    "https://github.com/surgeharb/evals-bench/commit/" + sha,
                },
              };
            }),
      ),
    ),
  })),
};
await Bun.write("dist/index.html", await render(board));
