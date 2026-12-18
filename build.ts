import { join } from "node:path";

export type Trial = {
  model: string;
  task: string;
  pass: boolean;
  ms?: number;
  usd?: number;
  tokens?: number;
  tools?: number;
  approvals?: number;
  note?: string;
  evidence?: {
    instruction?: string;
    prompt?: string;
    expected?: string;
    answer?: string;
    result?: Record<string, unknown>;
    diff?: string;
  };
};
export type Board = {
  schemaVersion?: 1;
  project?: string;
  experimentId?: string;
  datasetVersion?: string;
  title: string;
  label: string;
  suites: { name: string; method: string; runs: Trial[] }[];
};

import { validate } from "./validate.js";
export { validate };
export async function render(data: Board) {
  const html = await Bun.file(join(import.meta.dir, "board.html")).text();
  const validator = await Bun.file(join(import.meta.dir, "validate.js")).text();
  const lab =
    (await Bun.file(join(import.meta.dir, "standings.js")).text()) +
    "\n" +
    (await Bun.file(join(import.meta.dir, "lab.js")).text()) +
    "\n" +
    (await Bun.file(join(import.meta.dir, "library.js")).text()) +
    "\n" +
    (await Bun.file(join(import.meta.dir, "labeling.js")).text());
  const styles = (
    await Promise.all(
      ["lab.css", "standings.css"].map((file) =>
        Bun.file(join(import.meta.dir, file)).text(),
      ),
    )
  ).join("\n");
  const bundle = await Bun.build({
    entrypoints: [join(import.meta.dir, "browser.ts")],
    target: "browser",
    format: "iife",
    minify: true,
  });
  if (!bundle.success) throw Error(bundle.logs.join("\n"));
  const library = await bundle.outputs[0].text();
  const license = await Bun.file(join(import.meta.dir, "LICENSE")).text();
  return html
    .replace("<!doctype html>", () => `<!doctype html>\n<!--\n${license}-->`)
    .replace("/*LIBRARY*/", () => library)
    .replace("/*LAB*/", () => lab)
    .replace("/*STYLES*/", () => styles)
    .replace("/*VALIDATE*/", () =>
      validator.replace("export function validate", "function validate"),
    )
    .replace("/*DATA*/", () =>
      JSON.stringify(validate(data)).replaceAll("<", "\\u003c"),
    );
}
if (import.meta.main) {
  const [, , input, output] = Bun.argv;
  if (!input || !output?.endsWith(".html"))
    throw Error("Usage: bun build.ts input.json output.html");
  await Bun.write(output, await render(await Bun.file(input).json()));
}
