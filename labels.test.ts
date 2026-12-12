import { test, expect } from "bun:test";
import {
  tickets,
  assignment,
  merge,
  pairs,
  approved,
  restore,
  openPack,
  parse,
  aiPrompt,
} from "./labels";
const rows = Array.from({ length: 300 }, (_, i) => ({
  key: "INTERNAL-" + i,
  fields: {
    summary: "Fix form " + i,
    description: {
      type: "doc",
      content: [{ type: "text", text: "Sensitive details" }],
    },
  },
}));
const job = { ...tickets({ issues: rows }), owner: "Alice", batch: "first" };
const pack = assignment(job);
const votes = (name: string, n: number, kind: "Human" | "AI" = "Human") => ({
  format: "votes/1" as const,
  name,
  kind,
  batch: "first",
  votes: pack.tasks
    .slice(0, n)
    .map((t) => ({ id: t.id, label: "Small", note: "private" })),
});
test("300 Jira issues retain private source, share reviewed prompts only", () => {
  expect(job.items[0].source).toContain("Sensitive");
  const copy = assignment(merge(job, votes("Alice", 300)));
  expect(copy.tasks).toHaveLength(300);
  expect(JSON.stringify(copy)).not.toMatch(/INTERNAL|Sensitive|Alice|private/);
  expect(openPack(copy, "Bob").reviewers).toHaveLength(0);
  expect(parse('{"id":"a"}\n{"id":"b"}')).toHaveLength(2);
  expect(JSON.parse(aiPrompt(job, "A", 275).split("\n").at(-1)!)).toHaveLength(
    25,
  );
});
test("agreement only counts overlap and independent votes survive round trip", () => {
  const ai = votes("Bot", 3, "AI");
  ai.votes[0].label = "Expert";
  const j = merge(
    merge(merge(job, votes("Alice", 300)), votes("Bob", 298)),
    ai,
  );
  expect(pairs(j).map((p) => [p.equal, p.shared])).toEqual([
    [298, 298],
    [2, 3],
    [2, 3],
  ]);
  expect(restore(JSON.parse(JSON.stringify(j)))).toEqual(j);
  expect(() => approved(j)).toThrow();
  const dataset = approved({
    ...j,
    final: pack.tasks.map((t, i) => ({ id: t.id, label: i ? "Small" : "" })),
  });
  expect(dataset.cases).toHaveLength(299);
  expect(JSON.stringify(dataset)).not.toContain("private");
});
test("wrong rubric, unknown tasks, invalid labels and collisions rejected", () => {
  const j = merge(job, votes("Bob", 2));
  const v = votes("Bob", 2);
  expect(merge(j, v).reviewers).toHaveLength(1);
  for (const bad of [
    { batch: "other" },
    { votes: [{ id: "a", label: "Small" }] },
    { votes: [{ id: "T001", label: "Expert" }] },
    { votes: [{ id: "T001", label: "bug" }] },
  ])
    expect(() => merge(j, { ...v, ...bad })).toThrow();
});
