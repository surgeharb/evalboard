const payload = await Bun.stdin.json();
const input = payload.input?.q ?? payload.input;
if (typeof input !== "string" || !/^\d+ \+ \d+$/.test(input))
  throw Error("Expected addition");
const [a, b] = input.split(" + ").map(Number);
console.log(JSON.stringify({ output: String(a + b) }));
export {};
