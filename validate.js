function check(ok, message) {
  if (!ok) throw Error(message);
}
function fields(obj, required, optional = []) {
  check(
    obj &&
      typeof obj === "object" &&
      Object.keys(obj).every((k) => [...required, ...optional].includes(k)),
    "Unexpected field",
  );
  for (const key of required)
    check(typeof obj[key] === "string" && obj[key].trim(), "Missing " + key);
}
export function validate(data) {
  const versioned = Object.hasOwn(data, "schemaVersion");
  if (versioned) check(data.schemaVersion === 1, "Unsupported schema version");
  fields(
    data,
    [
      "title",
      "label",
      ...(versioned ? ["project", "experimentId", "datasetVersion"] : []),
    ],
    versioned ? ["schemaVersion", "suites"] : ["suites"],
  );

  check(Array.isArray(data.suites) && data.suites.length, "No suites");
  const names = new Set();
  for (const s of data.suites) {
    fields(s, ["name", "method"], ["runs"]);
    check(!names.has(s.name), "Duplicate suite");
    names.add(s.name);
    check(Array.isArray(s.runs) && s.runs.length, "No runs");
    for (const r of s.runs) {
      const metrics = ["ms", "usd", "tokens", "tools", "approvals"];
      fields(r, ["model", "task"], ["pass", "note", "evidence", ...metrics]);
      if (r.evidence !== undefined) {
        const e = r.evidence;
        fields(
          e,
          [],
          ["instruction", "prompt", "expected", "answer", "result", "diff"],
        );
        check(!Array.isArray(e), "Invalid evidence");
        for (const [key, value] of Object.entries(e))
          check(
            key === "result"
              ? value && typeof value === "object" && !Array.isArray(value)
              : typeof value === "string",
            "Invalid " + key,
          );
        if (e.diff !== undefined)
          check(
            /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(commit\/[a-f0-9]{7,40}|pull\/\d+\/files|compare\/[\w./-]+)$/i.test(
              e.diff,
            ),
            "Invalid GitHub diff",
          );
      }
      check(
        typeof r.pass === "boolean" &&
          (r.note === undefined || typeof r.note === "string"),
        "Invalid result",
      );
      for (const k of metrics)
        if (r[k] !== undefined)
          check(
            Number.isFinite(r[k]) &&
              r[k] >= 0 &&
              (["ms", "usd"].includes(k) || Number.isSafeInteger(r[k])),
            "Invalid " + k,
          );
    }
  }
  return data;
}
