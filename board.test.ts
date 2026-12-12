import { test, expect } from "bun:test";
import { render, validate } from "./build";
import { failures } from "./check";
import { convert } from "./promptfoo";
const row = { task: "Quiz", model: "A", pass: true };
const board = {
  title: "Test",
  label: "Fixture",
  suites: [{ name: "UI", method: "Example", runs: [row] }],
};
test("script breakout remains text", async () => {
  const html = await render({
    ...board,
    title: "</script><script>alert(1)</script>",
  });
  expect(html).not.toContain("<script>alert");
  expect(html).toContain("\\u003c/script>");
});
test("rejects invalid measurements and unknown fields", () => {
  for (const bad of [
    { usd: -1 },
    { pass: 1 },
    { ms: Infinity },
    { tools: 0.5 },
    { raw: "private" },
  ])
    expect(() =>
      validate({
        ...board,
        suites: [{ ...board.suites[0], runs: [{ ...row, ...bad }] }],
      }),
    ).toThrow();
});
test("missing repetitions, missing tasks and failures block release", () => {
  expect(failures(board, board)).toHaveLength(0);
  const copy = structuredClone(board);
  copy.suites[0].runs.push(row);
  expect(failures(copy, board)).toHaveLength(1);
  copy.suites[0].runs = [{ ...row, task: "Other", pass: false }];
  expect(failures(board, copy)).toHaveLength(2);
});
test("promptfoo drops raw output and preserves zero cost", () => {
  const r = convert(
    {
      results: {
        results: [
          {
            provider: { id: "demo" },
            promptIdx: 0,
            testCase: { description: "Quiz" },
            success: false,
            cost: 0,
            response: { output: "private" },
          },
        ],
      },
    },
    "UI",
    "Test",
  );
  expect(JSON.stringify(r)).not.toContain("private");
  expect(r.suites[0].runs[0].usd).toBe(0);
});
