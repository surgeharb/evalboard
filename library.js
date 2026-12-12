const snapshots = [];
let currentSet = 0,
  catalog = [],
  autopull = null,
  syncing = false;
function storeSnapshot(value) {
  const incoming = Bench.workspace(value);
  const idx = snapshots.findIndex(
    (x) => x.project === incoming.project && x.version === incoming.version,
  );
  if (idx < 0) currentSet = snapshots.push(incoming) - 1;
  else {
    const ordered = (w) =>
      JSON.stringify([...w.cases].sort((a, b) => a.id.localeCompare(b.id)));
    const old = snapshots[idx];
    if (ordered(old) !== ordered(incoming))
      throw Error("Case content changed. Choose a new dataset version.");
    snapshots[idx] = {
      ...incoming,
      experiments: [
        ...new Map(
          [...old.experiments, ...incoming.experiments].map((e) => [e.id, e]),
        ).values(),
      ],
    };
    currentSet = idx;
  }
}
async function pullDataset(id) {
  if (syncing) return;
  syncing = true;
  statusText("Syncing examples and experiments…");
  try {
    const list = await teamApi(
      "?dataset=" + encodeURIComponent(id),
      undefined,
      "langsmith",
    );
    if (!list.length) throw Error("Empty dataset");
    for (const w of list.slice().reverse()) storeSnapshot(w);
    if (el("snapshotPanel")) renderSnapshot();
    statusText(
      "Synced " +
        list.length +
        " versions · " +
        new Date().toLocaleTimeString(),
    );
  } finally {
    syncing = false;
  }
}
function library() {
  lab.innerHTML =
    '<div class="head"><h2>Datasets</h2><div class="row"><button id="labelTasks">Label tasks</button><select aria-label="Synthetic examples" id="pilot"><option value="">Try an example</option><option value="routing">Complexity routing</option><option value="review">PR reviewers</option><option value="skills">Skills on / off</option><option value="sample">Arithmetic</option></select><select id="kind" aria-label="Source"><option value="">Add dataset…</option><option value="omni">CloudWatch Omni</option><option value="bench">Private snapshot</option><option value="smith">LangSmith file</option><option value="sync">LangSmith sync</option></select></div></div>' +
    '<div id="importBox" hidden><div class="row"><div id="omniFields">' +
    field("setProject", "Project", "assistant") +
    field("setVersion", "Version", "v1") +
    '<label><span><input type="checkbox" id="join"> Join by case ID</span></label></div>' +
    button("choose", "Open JSON", true) +
    '<input type="file" id="sourceFile" accept=".json" hidden></div></div>' +
    '<div id="syncBox" hidden>' +
    (teamApi
      ? '<div class="row">' +
        button("discover", "List datasets") +
        '<select hidden id="remote" aria-label="LangSmith dataset"></select>' +
        button("sync", "Sync now", true) +
        '<label><span><input id="auto" type="checkbox"> Every 15 min while open</span></label></div>'
      : "<p>Run the team server with LANGSMITH_API_KEY to sync.</p>") +
    '</div><div id="snapshotPanel"></div>';
  bind("labelTasks", () => {
    clearInterval(autopull);
    labelsPage();
  });
  el("pilot").onchange = safe(() => {
    const key = val("pilot");
    if (!key) return;
    storeSnapshot(
      key === "sample"
        ? Bench.fromOmni(Bench.sample, "Demo arithmetic", "v1")
        : Bench.pilots[key],
    );
    el("kind").value = "";
    el("kind").onchange();
    renderSnapshot();
    el("pilot").value = "";
  });
  el("kind").onchange = () => {
    const k = val("kind");
    el("importBox").hidden = !k || k === "sync";
    el("syncBox").hidden = k !== "sync";
    el("omniFields").hidden = k !== "omni";
    if (k !== "sync") {
      clearInterval(autopull);
      if (el("auto")) el("auto").checked = false;
    }
  };
  bind("choose", () => el("sourceFile").click());
  el("sourceFile").onchange = safe(async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) throw Error("25 MiB import limit");
    const raw = JSON.parse(await file.text());
    const base = el("join").checked ? snapshots[currentSet] : undefined;
    if (val("kind") === "omni" && el("join").checked && !base)
      throw Error("Select a dataset first");
    const w =
      val("kind") === "bench"
        ? Bench.workspace(raw)
        : val("kind") === "smith"
          ? Bench.fromLangSmith(raw)
          : Bench.fromOmni(
              raw,
              base?.project ?? val("setProject"),
              base?.version ?? val("setVersion"),
              base,
            );
    storeSnapshot(w);
    renderSnapshot();
  });
  if (teamApi) {
    const select = el("remote");
    function fill() {
      select.hidden = !catalog.length;
      el("sync").disabled = !catalog.length;
      select.replaceChildren(...catalog.map((c) => new Option(c.name, c.id)));
    }
    fill();
    bind("discover", async () => {
      catalog = await teamApi("", undefined, "langsmith");
      fill();
      statusText(catalog.length + " datasets");
    });
    bind("sync", async () => {
      if (!select.value) throw Error("List datasets and choose one");
      await pullDataset(select.value);
    });
    el("auto").onchange = safe(async () => {
      clearInterval(autopull);
      if (!el("auto").checked) return;
      if (!select.value) {
        el("auto").checked = false;
        throw Error("Choose a dataset first");
      }
      autopull = setInterval(
        safe(() => pullDataset(select.value)),
        900000,
      );
      await pullDataset(select.value);
    });
  }
  renderSnapshot();
}
function renderSnapshot() {
  const panel = el("snapshotPanel"),
    w = snapshots[currentSet];
  if (!w) {
    panel.innerHTML =
      '<div class="empty">Add a dataset or try a synthetic example.</div>';
    return;
  }
  panel.innerHTML =
    '<div class="row"><label>Dataset version<select id="snapshot">' +
    snapshots
      .map(
        (s, i) =>
          '<option value="' +
          i +
          '">' +
          esc(s.project + " / " + s.version) +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    button("privateExport", "Export snapshot") +
    button("toPlay", "Edit cases") +
    (document.querySelector("meta[name=local-runner]")
      ? button("replay", "Run local target")
      : "") +
    "</div><article><h3>" +
    w.cases.length +
    (w.cases.length === 1 ? " case" : " cases") +
    " · " +
    w.experiments.length +
    (w.experiments.length === 1 ? " experiment" : " experiments") +
    '</h3><div class="row"><label>Experiment<select id="recorded">' +
    w.experiments
      .map(
        (e, i) =>
          '<option value="' +
          i +
          '">' +
          esc(e.name + " · " + e.attempts.length + " attempts") +
          "</option>",
      )
      .join("") +
    '</select></label><label>Grader<select id="evaluation"></select></label><label id="cutoff">Minimum score<input type="number" step="any" value="0.8" id="threshold"></label>' +
    field("reportId", "Report ID", "trial-" + (reports.length + 1)) +
    button("evaluate", "Grade offline", true) +
    '</div><div id="caseInfo"></div></article>';
  el("snapshot").selectedIndex = currentSet;
  el("snapshot").onchange = (e) => {
    currentSet = e.target.selectedIndex;
    renderSnapshot();
  };
  bind("privateExport", () => downloadFile(w, "private-snapshot"));
  if (el("replay"))
    bind("replay", async () => {
      el("replay").disabled = true;
      statusText("Running " + w.cases.length + " cases…");
      try {
        const e = await teamApi(
          "",
          {
            project: w.project,
            version: w.version,
            cases: w.cases.map(({ id, input }) => ({ id, input })),
          },
          "offline",
        );
        e.name = "Local run " + (w.experiments.length + 1);
        storeSnapshot({ ...w, experiments: [e] });
        renderSnapshot();
        el("recorded").selectedIndex =
          snapshots[currentSet].experiments.length - 1;
        el("recorded").onchange();
        statusText("Replay complete. Grade the new outputs.");
      } finally {
        if (el("replay")) el("replay").disabled = false;
      }
    });
  const chosen = () => w.experiments[el("recorded").selectedIndex];
  const refresh = () => {
    const attempts = chosen()?.attempts ?? [];
    const scores = unique(attempts.flatMap((a) => Object.keys(a.scores)));
    el("evaluation").replaceChildren(
      new Option("Exact match", "Exact match"),
      new Option("Contains", "Contains"),
      ...scores.map((s) => new Option("Score · " + s, "score:" + s)),
    );
    el("cutoff").hidden = true;
    el("evaluate").disabled = !attempts.length;
    const lookup = new Map(w.cases.map((c) => [c.id, c]));
    const rows = attempts.length
      ? attempts
      : w.cases.map((c) => ({ caseId: c.id }));
    const snippet = (v) =>
      v == null ? "—" : esc(Bench.asText(v).slice(0, 100));
    const labels = unique(w.cases.map((c) => c.expected));
    const positive = labels.find((x) => ["Expert", "Flag", "Pass"].includes(x));
    let summary = "";
    if (
      (labels.length === 2 || positive === "Pass") &&
      positive &&
      attempts.length &&
      attempts.every(
        (a) =>
          labels.includes(a.output) ||
          (positive === "Pass" && a.output === "Fail"),
      )
    ) {
      summary = table(
        [
          "Variant",
          "Correct",
          "Missed " + positive,
          "False " + positive,
          "Total USD",
        ],
        unique(attempts.map((a) => a.variant)).map((v) => {
          const group = attempts.filter((a) => a.variant === v);
          const wrong = group.filter(
            (a) => lookup.get(a.caseId).expected !== a.output,
          );
          return [
            esc(v),
            group.length - wrong.length + " / " + group.length,
            wrong.filter((a) => a.output !== positive).length,
            wrong.filter((a) => a.output === positive).length,
            group.every((a) => a.usd != null)
              ? usd(sum(group.map((a) => a.usd)))
              : "—",
          ];
        }),
      );
    }
    el("caseInfo").innerHTML =
      summary +
      "<small>Preview · " +
      unique(attempts.map((a) => a.caseId)).length +
      " of " +
      w.cases.length +
      " cases observed · up to 20 rows</small>" +
      table(
        ["Case", "Variant", "Input", "Expected", "Output", "Scores"],
        rows.slice(0, 20).map((a) => {
          const c = lookup.get(a.caseId);
          return [
            esc(c.id),
            esc(a.variant ?? "—"),
            snippet(c.input),
            snippet(c.expected),
            a.error ? "Error" : snippet(a.output),
            esc(
              Object.entries(a.scores ?? {})
                .map(([k, v]) => k + " " + v)
                .join(", ") || "—",
            ),
          ];
        }),
      );
  };
  el("recorded").onchange = refresh;
  refresh();
  el("evaluation").onchange = () =>
    (el("cutoff").hidden = !val("evaluation").startsWith("score:"));
  bind("evaluate", () => {
    const id = val("reportId");
    if (reports.some((r) => r.project === w.project && r.experimentId === id))
      throw Error("Choose a new report ID");
    local(
      Bench.grade(
        w,
        el("recorded").selectedIndex,
        val("evaluation"),
        el("threshold").valueAsNumber,
        id,
      ),
    );
    openSuite(0);
  });
  bind("toPlay", () => {
    const cases = [...w.cases]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((c, i) => ({
        task: "Case " + (i + 1),
        input: Bench.asText(c.input),
        expected: Bench.asText(c.expected),
      }));
    const variants = [];
    for (const e of w.experiments) {
      for (const model of unique(e.attempts.map((a) => a.variant))) {
        const runs = e.attempts.filter((a) => a.variant === model);
        const map = new Map(runs.map((a) => [a.caseId, a.output]));
        if (
          runs.length === cases.length &&
          w.cases.every((c) => map.get(c.id) != null)
        )
          variants.push({
            model: e.name === model ? model : e.name + " / " + model,
            outputs: [...w.cases]
              .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
              .map((c) => Bench.asText(map.get(c.id))),
          });
      }
    }
    draft = validateCases({
      project: w.project,
      datasetVersion: w.version,
      cases,
    });
    answers = variants;
    scratch = null;
    runName = "trial-" + Date.now();
    showPage("play");
    if (!variants.length)
      statusText(
        "Add outputs for every case. Only complete single-attempt variants transfer.",
      );
  });
}
