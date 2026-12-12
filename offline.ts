import { workspace, grade, type Workspace } from "./workspace";
import { validate } from "./validate.js";
import { fromOmni } from "./connectors/omni";
import { fromLangSmith } from "./connectors/langsmith";

export async function replay(
  raw: Workspace,
  command: string[],
  variant: string,
) {
  const w = workspace(raw);
  if (!command.length || command.some((v) => typeof v !== "string"))
    throw Error("Invalid runner");
  const attempts = [];
  for (const c of w.cases) {
    const start = performance.now();
    const proc = Bun.spawn(command, {
      stdin: new Blob([JSON.stringify({ input: c.input }) + "\n"]),
      stdout: "pipe",
      stderr: "ignore",
      env: { PATH: process.env.PATH, LANG: "en_US.UTF-8" },
    });
    const timer = setTimeout(() => proc.kill(9), 30000);
    try {
      const result = await new Response(proc.stdout).text();
      if ((await proc.exited) !== 0) throw Error("Runner failed");
      const { output } = JSON.parse(result);
      if (output == null) throw Error("Missing output");
      attempts.push({
        id: crypto.randomUUID(),
        caseId: c.id,
        variant,
        output,
        ms: performance.now() - start,
        scores: {},
      });
    } finally {
      clearTimeout(timer);
    }
  }
  return workspace({
    ...w,
    experiments: [
      ...w.experiments,
      { id: crypto.randomUUID(), name: variant, attempts },
    ],
  });
}

if (import.meta.main) {
  const [action, file, out, ...args] = Bun.argv.slice(2);
  if (!out || file === out) throw Error("Use distinct input and output paths");
  const input = await Bun.file(file).json();
  let result;
  switch (action) {
    case "omni":
      result = fromOmni(
        input,
        args[0],
        args[1],
        args[2] ? workspace(await Bun.file(args[2]).json()) : undefined,
      );
      break;
    case "langsmith":
      result = fromLangSmith(input);
      break;
    case "run":
      result = await replay(input, args.slice(1), args[0]);
      break;
    case "grade":
      result = validate(
        grade(input, Number(args[0]), args[1], Number(args[3]), args[2]),
      );
      break;
    default:
      throw Error("Expected omni, langsmith, run or grade");
  }
  await Bun.write(out, JSON.stringify(result, null, 2));
}
