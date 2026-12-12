const lab = el("lab");
let teamApi = null;
const reports = [];
function remember(r) {
  if (!r.schemaVersion) return;
  const i = reports.findIndex(
    (x) => x.project === r.project && x.experimentId === r.experimentId,
  );
  if (i < 0) reports.push(r);
  else reports[i] = r;
}
remember(data);
const safe =
  (fn) =>
  async (...args) => {
    statusText("");
    try {
      await fn(...args);
    } catch (e) {
      statusText(e.message);
    }
  };
const bind = (id, fn) => (el(id).onclick = safe(fn));
const val = (id) => el(id).value.trim();
const field = (id, label, v) =>
  "<label>" + label + '<input id="' + id + '" value="' + esc(v) + '"></label>';
const button = (id, label, primary = false) =>
  '<button id="' +
  id +
  '" class="' +
  (primary ? "go" : "") +
  '">' +
  label +
  "</button>";
function downloadFile(value, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  link.download = name + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
const sample = {
  project: "Assistant",
  datasetVersion: "v1",
  cases: [
    {
      task: "Quiz",
      input: "How many days are in a leap year?",
      expected: "366",
    },
    {
      task: "Order status",
      input: "A guest requested a booking. Has it been confirmed?",
      expected: "Pending",
    },
    {
      task: "Reminder",
      input: "What time is 30 minutes after 14:15?",
      expected: "14:45",
    },
  ],
};
const versions = [];
let draft = structuredClone(sample),
  answers = [
    { model: "Baseline", outputs: ["366", "Confirmed", "14:45"] },
    { model: "Candidate", outputs: ["366", "Pending", "14:45"] },
  ],
  round = null;
let runName = "trial-1",
  scratch = null;
function validateCases(d) {
  if (
    !d ||
    ![d.project, d.datasetVersion].every(
      (x) => typeof x === "string" && x.trim(),
    ) ||
    !Array.isArray(d.cases) ||
    !d.cases.length
  )
    throw Error("Provide a project, version and cases");
  const cases = d.cases.map((c) => {
    if (
      ![c.task, c.input, c.expected].every(
        (x) => typeof x === "string" && x.trim(),
      )
    )
      throw Error("Each case needs task, input and expected text");
    return { task: c.task.trim(), input: c.input, expected: c.expected };
  });
  if (unique(cases.map((c) => c.task)).length !== cases.length)
    throw Error("Task names must be unique");
  return {
    project: d.project.trim(),
    datasetVersion: d.datasetVersion.trim(),
    cases,
  };
}
function saveVersion(input) {
  const d = validateCases(input);
  const old = versions.find(
    (x) => x.project === d.project && x.datasetVersion === d.datasetVersion,
  );
  if (old && JSON.stringify(old) !== JSON.stringify(d))
    throw Error("Version already frozen. Choose a new version.");
  if (!old) versions.push(d);
  return d;
}
function play() {
  lab.innerHTML =
    '<h2>Experiment playground</h2><p>Match outputs to cases in order. Export before closing.</p><div class="grid"><article><h3>01　Dataset</h3><div class="row">' +
    field("project", "Project", draft.project) +
    field("version", "Version", draft.datasetVersion) +
    '</div><label>Cases · JSON<textarea id="cases" rows="13"></textarea></label><div class="row">' +
    button("freeze", "Freeze version") +
    button("saveSet", "Export dataset") +
    button("loadSet", "Import dataset") +
    '<input type="file" id="datasetFile" accept=".json" hidden></div><select id="versions" aria-label="Saved versions"><option value="">Session versions (' +
    versions.length +
    ")</option>" +
    versions
      .map(
        (d, i) =>
          '<option value="' +
          i +
          '">' +
          esc(d.project + " / " + d.datasetVersion) +
          "</option>",
      )
      .join("") +
    '</select></article><article><h3>02　Experiment</h3><div class="row">' +
    field("experiment", "Experiment ID", runName) +
    '<label>Grader<select id="rule"><option>Exact match</option><option>Contains</option></select></label></div><label>Model outputs · JSON<textarea id="answers" rows="13"></textarea></label><div class="row">' +
    button("run", "Run evaluation", true) +
    button("blind", "Start blind grading") +
    "</div><small></small></article></div>";
  el("cases").value = JSON.stringify(draft.cases, null, 2);
  el("answers").value = JSON.stringify(answers, null, 2);
  const controls = [
    "project",
    "version",
    "cases",
    "answers",
    "experiment",
    "rule",
  ];
  if (scratch) for (const id of controls) el(id).value = scratch[id];
  lab.oninput = () => {
    scratch = Object.fromEntries(controls.map((id) => [id, el(id).value]));
  };
  const read = () =>
    saveVersion({
      project: val("project"),
      datasetVersion: val("version"),
      cases: JSON.parse(el("cases").value),
    });
  const change = (d) => {
    draft = d;
    if (scratch) {
      scratch.project = d.project;
      scratch.version = d.datasetVersion;
      scratch.cases = JSON.stringify(d.cases, null, 2);
    }
    play();
  };
  bind("freeze", () => {
    draft = read();
    play();
    statusText("Version frozen in this session");
  });
  bind("saveSet", () => downloadFile(read(), "dataset"));
  bind("loadSet", () => el("datasetFile").click());
  el("datasetFile").onchange = safe(async (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5242880) throw Error("5 MB limit");
      change(saveVersion(JSON.parse(await file.text())));
    }
  });
  el("versions").onchange = (e) => {
    if (e.target.value !== "") change(versions[+e.target.value]);
  };
  function start(blind) {
    if (round) throw Error("Finish or discard the current blind review first.");
    const d = read(),
      id = val("experiment"),
      a = JSON.parse(el("answers").value);
    if (
      !id ||
      reports.some((r) => r.project === d.project && r.experimentId === id)
    )
      throw Error("Use a new experiment ID");
    if (
      !Array.isArray(a) ||
      !a.length ||
      a.some(
        (x) =>
          typeof x.model !== "string" ||
          !x.model.trim() ||
          !Array.isArray(x.outputs) ||
          x.outputs.length !== d.cases.length ||
          x.outputs.some((y) => typeof y !== "string"),
      ) ||
      unique(a.map((x) => x.model.trim())).length !== a.length
    )
      throw Error("Provide distinct model names and one text output per case");
    if (blind && a.length < 2)
      throw Error("Blind grading needs two or more models");
    draft = d;
    answers = a;
    runName = id;
    const method = blind ? "Blind human grading" : val("rule");
    const batch = {
      schemaVersion: 1,
      project: d.project,
      experimentId: id,
      datasetVersion: d.datasetVersion,
      title: "Experiment results",
      label: method,
      suites: [{ name: "Playground", method, runs: [] }],
    };
    const queue = d.cases.map((c, i) => {
      const items = a.map((x) => ({
        model: x.model.trim(),
        output: x.outputs[i],
      }));
      for (let n = items.length - 1; n > 0; n--) {
        const j = Math.floor(Math.random() * (n + 1));
        [items[n], items[j]] = [items[j], items[n]];
      }
      return { c, items };
    });
    if (blind) {
      round = { batch, queue, index: 0 };
      showPage("grade");
      return;
    }
    for (const { c, items } of queue)
      for (const item of items)
        batch.suites[0].runs.push({
          model: item.model,
          task: c.task,
          pass:
            method === "Exact match"
              ? item.output.trim() === c.expected.trim()
              : item.output.trim().includes(c.expected.trim()),
        });
    finish(batch);
  }
  bind("run", () => start(false));
  bind("blind", () => start(true));
}
function finish(batch) {
  runName = "trial-" + Date.now();
  scratch = null;
  local(batch);
  openSuite(0);
}
function grade() {
  if (!round) {
    lab.innerHTML =
      "<h2>Blind grading</h2><p>Start in Playground with two or more sets of outputs. Judge each answer before revealing the models.</p>" +
      button("begin", "Open playground", true);
    bind("begin", () => showPage("play"));
    return;
  }
  const { batch, queue, index } = round,
    { c, items } = queue[index];
  lab.innerHTML =
    "<h2>" +
    esc(c.task) +
    " · " +
    (index + 1) +
    " / " +
    queue.length +
    "</h2><p>" +
    esc(c.input) +
    "</p><p>Expected: " +
    esc(c.expected) +
    '</p><div class="grid">' +
    items
      .map(
        (item, i) =>
          "<article><small>Answer " +
          (i + 1) +
          '</small><div class="answer">' +
          esc(item.output) +
          '</div><div class="row"><select aria-label="Answer ' +
          (i + 1) +
          ' verdict" id="verdict' +
          i +
          '"><option value="">Choose verdict</option><option>Pass</option><option>Fail</option></select></div></article>',
      )
      .join("") +
    '</div><div class="row">' +
    button(
      "next",
      index + 1 === queue.length ? "Reveal results" : "Next case",
      true,
    ) +
    button("discard", "Discard review") +
    "</div>";
  bind("discard", async () => {
    if (await ask("Discard the current review?")) {
      round = null;
      showPage("play");
    }
  });
  bind("next", () => {
    const votes = items.map((x, i) => val("verdict" + i));
    if (votes.some((x) => !x)) {
      el("lab").querySelector('select:has(option:checked[value=""])').focus();
      el("next").textContent = "Grade every answer first";
      return;
    }
    items.forEach((item, i) =>
      batch.suites[0].runs.push({
        task: c.task,
        model: item.model,
        pass: votes[i] === "Pass",
      }),
    );
    if (++round.index === queue.length) {
      round = null;
      finish(batch);
    } else grade();
  });
}
function trends() {
  lab.innerHTML =
    '<h2>Experiment trends</h2><p>Compare the same project, dataset, method and task set. Reports appear in load order, oldest first. Select the latest report as your starting point.</p><div class="row">' +
    button("addReports", "Add reports") +
    '<input id="files" type="file" multiple hidden accept=".json">' +
    (teamApi ? button("fetchHistory", "Load team series") : "") +
    '<select id="anchor" aria-label="Reference experiment">' +
    reports
      .map(
        (r, i) =>
          '<option value="' +
          i +
          '" ' +
          (r === data ? "selected" : "") +
          ">" +
          esc(r.project + " / " + r.experimentId + " / " + r.datasetVersion) +
          "</option>",
      )
      .join("") +
    '</select></div><div id="series"></div>';
  bind("addReports", () => el("files").click());
  el("files").onchange = safe(async (e) => {
    const incoming = [];
    for (const f of e.target.files) {
      if (f.size > 5242880) throw Error("5 MB limit");
      const r = validate(JSON.parse(await f.text()));
      if (!r.schemaVersion) throw Error("Trends require v1 reports");
      incoming.push(r);
    }
    incoming.forEach(remember);
    trends();
    el("anchor").value = reports.indexOf(incoming.at(-1));
    series();
  });
  if (teamApi)
    bind("fetchHistory", async () => {
      const ref = reports[+val("anchor")];
      const list = (await teamApi())
        .reverse()
        .filter(
          (r) =>
            r.project === ref?.project && r.dataset === ref?.datasetVersion,
        );
      const loaded = [];
      for (const r of list)
        loaded.push(
          validate(
            await teamApi(
              "?" +
                new URLSearchParams({
                  project: r.project,
                  experiment: r.experiment,
                }),
            ),
          ),
        );
      for (const r of loaded) {
        const i = reports.findIndex(
          (x) => x.project === r.project && x.experimentId === r.experimentId,
        );
        if (i >= 0) reports.splice(i, 1);
        remember(r);
      }
      trends();
      if (loaded.length) {
        el("anchor").value = reports.length - 1;
        series();
      } else statusText("No matching team reports");
    });
  function series() {
    const ref = reports[+val("anchor")];
    if (!ref) {
      el("series").textContent = "Add a versioned report.";
      return;
    }
    el("series").innerHTML =
      '<div class="row"><label>Suite<select id="suiteTrend">' +
      options(ref.suites.map((s) => s.name)) +
      '</select></label><label>Model<select id="modelTrend"></select></label><label>Metric<select id="metric">' +
      options(["Pass rate", "Median time", "Mean cost"]) +
      '</select></label></div><article id="chart"></article>';
    function suiteChanged() {
      el("modelTrend").innerHTML = options(
        unique(
          ref.suites[el("suiteTrend").selectedIndex].runs.map((r) => r.model),
        ),
      );
      plot();
    }
    function plot() {
      const base = ref.suites[el("suiteTrend").selectedIndex],
        m = el("modelTrend").value;
      const key = ["score", "time", "cost"][el("metric").selectedIndex];
      const tasks = (rs) =>
        JSON.stringify(unique(rs.map((x) => x.task)).sort());
      const points = [];
      for (const r of reports) {
        if (
          r.project !== ref.project ||
          r.datasetVersion !== ref.datasetVersion
        )
          continue;
        const s = r.suites.find(
          (x) => x.name === base.name && x.method === base.method,
        );
        if (!s) continue;
        const rs = s.runs.filter((x) => x.model === m);
        if (tasks(rs) !== tasks(base.runs)) continue;
        points.push({ name: r.experimentId, value: stats(rs)[key] });
      }
      const max =
        key === "score"
          ? 1
          : Math.max(0.000001, ...points.map((p) => p.value ?? 0));
      el("chart").innerHTML =
        "<h3>" +
        points.length +
        " comparable experiments</h3>" +
        (points.length < 2
          ? "<small>Add another compatible report to see change.</small>"
          : "") +
        '<div class="bars">' +
        points
          .map(
            (p) =>
              "<div><span>" +
              esc(p.name) +
              '</span><i style="width:' +
              (100 * (p.value ?? 0)) / max +
              '%"></i><b>' +
              { score: pct, time: seconds, cost: usd }[key](p.value) +
              "</b></div>",
          )
          .join("") +
        "</div>";
    }
    el("suiteTrend").onchange = suiteChanged;
    el("modelTrend").onchange = el("metric").onchange = plot;
    suiteChanged();
  }
  el("anchor").onchange = series;
  series();
}
function connect() {
  lab.innerHTML =
    '<h2>Connect a source</h2><p>Run these commands from the repository root. Keep keys in your terminal.</p><article><div class="row"><label>Source<select id="provider"><option value="omni">CloudWatch Omni</option><option value="logs">CloudWatch Logs Insights</option><option value="langsmith">LangSmith</option><option value="posthog">PostHog</option></select></label>' +
    field("slug", "Project", "assistant") +
    field("batch", "Experiment", "trial-42") +
    field("dataset", "Dataset", "v1") +
    '</div><p id="hint"></p><pre id="command"></pre>' +
    button("copy", "Copy command", true) +
    "</article><p>One graded attempt per row. Required fields: suite, task, model, pass. Optional: ms, usd, tokens, tools, approvals. Include experimentId and datasetVersion for Omni, LangSmith and PostHog. Use approved aliases only.</p>";
  function update() {
    const source = val("provider"),
      params = ["slug", "batch", "dataset"].map(val);
    const valid = params.every((x) =>
      /^[A-Za-z0-9][A-Za-z0-9_.-]{0,80}$/.test(x),
    );
    el("copy").disabled = !valid;
    if (!valid) {
      el("command").textContent =
        "Use letters, numbers, dots, dashes and underscores. Start with a letter or number.";
      return;
    }
    const [project, id, dataset] = params;
    const hints = {
      omni: "Set QUERY_ID to a completed Omni telemetry query scoped to this experiment. Use an AWS CLI release with cloudwatchomni support.",
      logs: "Set QUERY_ID to a completed Logs Insights query filtered to this experiment and dataset. Check the row count before submission.",
      langsmith:
        "Save an array of graded root runs to private/langsmith.json. Put each attempt in extra.metadata or metadata. This command converts your local export.",
      posthog:
        "Set POSTHOG_HOST to your trusted regional API origin, POSTHOG_PROJECT_ID to the numeric project ID and POSTHOG_PERSONAL_API_KEY to a query-read key. Uses eval_result events.",
    };
    el("hint").textContent = hints[source];
    const path = "private/" + source + ".json";
    let cmd = "umask 077 && mkdir -p private &&\n";
    if (source === "omni" || source === "logs")
      cmd +=
        "aws " +
        (source === "omni"
          ? "cloudwatchomni get-telemetry-query-results"
          : "logs get-query-results") +
        ' --query-id "${QUERY_ID:?}" --output json > ' +
        path +
        " &&\n";
    if (source === "posthog") {
      const cols = [
        "suite",
        "task",
        "model",
        "pass",
        "ms",
        "usd",
        "tokens",
        "tools",
        "approvals",
        "experimentId",
        "datasetVersion",
      ]
        .map((k) => "properties." + k + " AS " + k)
        .join(", ");
      const query =
        "SELECT " +
        cols +
        " FROM events WHERE event = 'eval_result' AND properties.experimentId = '" +
        id +
        "' AND properties.datasetVersion = '" +
        dataset +
        "' LIMIT 10000";
      cmd +=
        'curl --fail-with-body --silent --show-error --proto "=https" "${POSTHOG_HOST:?}/api/projects/${POSTHOG_PROJECT_ID:?}/query/" -H "Authorization: Bearer ${POSTHOG_PERSONAL_API_KEY:?}" -H "Content-Type: application/json" --data-binary @- > ' +
        path +
        " <<'QUERY' &&\n" +
        JSON.stringify({ query: { kind: "HogQLQuery", query } }) +
        "\nQUERY\n";
    }
    el("command").textContent =
      cmd +
      "bun providers.ts " +
      source +
      " " +
      path +
      " private/" +
      id +
      ".report.json " +
      params.join(" ");
  }
  lab.oninput = update;
  update();
  bind("copy", async () => {
    await navigator.clipboard.writeText(el("command").textContent);
    statusText("Command copied");
  });
}
function showPage(name) {
  if (round && name === "play") name = "grade";
  el("filesMenu").hidden = name !== "board";
  el("source").hidden = name !== "board";
  el("team").open = false;
  el("filesMenu").open = false;
  clearInterval(autopull);
  lab.oninput = null;
  lab.hidden = name === "board";
  main.hidden = !lab.hidden;
  el("bar").style.display = name === "grade" && round ? "none" : "";
  nav.style.display = name === "grade" && round ? "none" : "";
  document
    .querySelectorAll("[data-page]")
    .forEach((b) =>
      b.classList.toggle(
        "selected",
        b.dataset.page === (name === "grade" ? "play" : name),
      ),
    );
  if (!lab.hidden)
    ({ library, play, grade, trend: trends, cli: connect })[name]();
  else lab.replaceChildren();
}
document.querySelectorAll("[data-page]").forEach(
  (b) =>
    (b.onclick = () => {
      statusText("");
      showPage(b.dataset.page);
    }),
);
