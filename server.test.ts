import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { service } from "./server";
import { ingest } from "./ingest";
import { validate } from "./validate.js";
const row = {
  suite: "Review",
  task: "Grade",
  model: "A",
  pass: "false",
  usd: "0",
  "@ptr": "secret",
  "@message": "secret",
};
const query = {
  status: "Complete",
  results: [Object.entries(row).map(([field, value]) => ({ field, value }))],
};
const board = ingest(query, "test", "one", "v1");
test("allowlisted CloudWatch fields, no partial queries", () => {
  expect(JSON.stringify(board)).not.toContain("secret");
  expect(board.suites[0].runs[0]).toEqual({
    model: "A",
    task: "Grade",
    pass: false,
    usd: 0,
  });
  for (const extra of [
    { status: "Running" },
    { nextToken: "a" },
    { statistics: { recordsMatched: 2 } },
  ])
    expect(() => ingest({ ...query, ...extra }, "test", "one", "v1")).toThrow();
});
test("legacy migration preserves runs and rejects unknown versions", () => {
  const { title, label, suites } = board;
  expect(ingest({ title, label, suites }, "test", "one", "v1")).toEqual(board);
  expect(() => validate({ ...board, schemaVersion: 2 })).toThrow();
});
test("private submissions, replay, conflict, history and retrieval", async () => {
  const secret = "x".repeat(32);
  const serve = service(new Database(":memory:"), secret, "demo");
  const call = (body?: any, q = "", token = secret) =>
    serve(
      new Request("http://localhost/api/v1/reports" + q, {
        method: body ? "POST" : "GET",
        headers: { authorization: "Bearer " + token },
        body: body && JSON.stringify(body),
      }),
    );
  expect((await call(board, "", "wrong")).status).toBe(401);
  expect((await call(board)).status).toBe(201);
  expect((await call(board)).status).toBe(200);
  expect((await call({ ...board, label: "changed" })).status).toBe(409);
  expect(await (await call()).json()).toHaveLength(1);
  expect(
    await (await call(undefined, "?project=test&experiment=one")).json(),
  ).toEqual(board);
  const other = structuredClone(board);
  other.suites[0].runs[0].evidence = { answer: "local" };
  expect((await call(other)).status).toBe(400);
  delete other.suites[0].runs[0].evidence;
  other.suites[0].runs[0].note = "raw";
  expect((await call(other)).status).toBe(400);
});
