const L = Bench.labels;
let job = null,
  position = 0,
  mode = "setup",
  filter = "all",
  aiStart = 0,
  aiName = "Model A",
  dirty = false,
  autoSave = false;
const draftKey = "evals-bench:labels:1";
function changed() {
  dirty = true;
  if (autoSave)
    try {
      localStorage.setItem(draftKey, JSON.stringify(job));
    } catch {
      autoSave = false;
      statusText("Browser storage unavailable. Download your project.");
    }
}
window.addEventListener("beforeunload", (event) => {
  if (dirty && !autoSave) {
    event.preventDefault();
    event.returnValue = true;
  }
});
function loadJob(value, modeName) {
  job = value;
  const voted = new Set(
    job.reviewers.find((r) => r.name === job.owner)?.votes.map((v) => v.id) ??
      [],
  );
  position = job.batch
    ? Math.max(
        0,
        job.items.filter((t) => !t.omit).findIndex((t) => !voted.has(t.id)),
      )
    : 0;
  filter = "all";
  aiStart = 0;
  mode = modeName ?? (job.batch ? "vote" : "setup");
  autoSave = false;
  dirty = false;
  labelsPage();
}
function ingestLabels(raw) {
  if (raw.format === "label-project/1") return loadJob(L.restore(raw));
  if (raw.format === "tasks/1") {
    lab.innerHTML =
      '<h2>Independent review</h2><div class="row">' +
      field("reviewer", "Your name", "") +
      button("beginReview", "Start labeling", true) +
      "</div>";
    bind("beginReview", () => loadJob(L.openPack(raw, val("reviewer"))));
    return;
  }
  loadJob(L.tickets(raw));
}
async function readLabels(file) {
  if (!file || file.size > 25 * 1024 * 1024)
    throw Error("Choose a file under 25 MiB");
  return L.parse(await file.text());
}
function labelsPage() {
  if (!job) {
    let saved = false;
    try {
      saved = !!localStorage.getItem(draftKey);
    } catch {}
    lab.innerHTML =
      '<h2>Label tasks</h2><p>Open tickets, a project or a reviewer assignment. JSON or JSONL.</p><div class="row">' +
      button("loadLabel", "Open file", true) +
      '<input type="file" id="labelFile" hidden accept=".json,.jsonl">' +
      (saved ? button("resume", "Resume local draft") : "") +
      (snapshots.length ? button("fromSet", "Use selected dataset") : "") +
      button("tryLabel", "Try example") +
      "</div><details><summary>AI extraction prompt</summary><pre>" +
      esc(L.extraction()) +
      "</pre><small>Use approved, redacted tickets. Upload the returned JSON and edit each task.</small></details>";
    bind("loadLabel", () => el("labelFile").click());
    el("labelFile").onchange = safe(async (e) =>
      ingestLabels(await readLabels(e.target.files[0])),
    );
    if (saved)
      bind("resume", () => {
        ingestLabels(JSON.parse(localStorage.getItem(draftKey)));
        autoSave = true;
        labelsPage();
      });
    if (snapshots.length)
      bind("fromSet", () => ingestLabels(snapshots[currentSet]));
    bind("tryLabel", () => ingestLabels(Bench.pilots.routing));
    return;
  }
  const frozen = !!job.batch;
  const tasks = job.items.filter((x) => !x.omit);
  const my = job.reviewers.find((x) => x.name === job.owner);
  const answered = my?.votes.length ?? 0;
  const title =
    mode === "setup"
      ? "Prepare tasks"
      : mode === "vote"
        ? "Label tasks"
        : "Compare labels";
  lab.innerHTML =
    '<div class="head"><h2>' +
    title +
    '</h2><div class="row">' +
    button("saveJob", "Save JSON") +
    '<details class="labelMenu"><summary>Project</summary><div class="row"><label><span><input id="autosave" type="checkbox" ' +
    (autoSave ? "checked" : "") +
    "> Save draft in this browser</span></label>" +
    button("forget", "Clear local draft") +
    button("closeJob", "Close project") +
    (frozen ? button("fork", "Revise as new version") : "") +
    '</div></details></div></div><div id="labelBody"></div>';
  bind("saveJob", () => {
    downloadFile(job, "label-project");
    dirty = false;
    statusText("Keep this private project file to resume.");
  });
  bind("closeJob", async () => {
    if (dirty && !autoSave && !(await ask("Close without saving changes?")))
      return;
    job = null;
    dirty = false;
    autoSave = false;
    labelsPage();
  });
  bind("forget", async () => {
    if (await ask("Clear the saved draft on this browser?")) {
      localStorage.removeItem(draftKey);
      autoSave = false;
      labelsPage();
    }
  });
  el("autosave").onchange = safe(async (e) => {
    if (
      e.target.checked &&
      localStorage.getItem(draftKey) &&
      !(await ask("Replace the saved browser draft?"))
    ) {
      e.target.checked = false;
      return;
    }
    autoSave = e.target.checked;
    if (autoSave) changed();
    e.target.checked = autoSave;
  });
  if (frozen)
    bind("fork", async () => {
      if (
        !(await ask(
          "Start a new version without votes? Save your current JSON first.",
        ))
      )
        return;
      loadJob({
        ...job,
        version: job.version + "-next",
        batch: "",
        reviewers: [],
        final: [],
      });
      changed();
    });
  const body = el("labelBody");
  if (!frozen) {
    const item = job.items[position];
    body.innerHTML =
      '<div class="row">' +
      field("jobTitle", "Project", job.project) +
      field("jobVersion", "Version", job.version) +
      field("jobOwner", "Your name", job.owner) +
      '</div><label>Labels · comma separated<input id="choices" value="' +
      esc(job.choices.join(", ")) +
      '"></label><label>Reviewer instructions<textarea rows="2" id="guide">' +
      esc(job.instructions) +
      '</textarea></label><div class="row">' +
      pager(job.items, position) +
      '<label><span><input id="omit" type="checkbox" ' +
      (item.omit ? "checked" : "") +
      '> Exclude</span></label></div><div class="grid"><article><small>Original · ' +
      esc(item.sourceId) +
      '</small><div class="ticket">' +
      esc(item.source) +
      '</div></article><label>Task shown to reviewers<textarea id="wording" rows="5">' +
      esc(item.prompt) +
      '</textarea></label></div><div class="row">' +
      button("freezeLabels", "Start review · " + tasks.length, true) +
      "</div>";
    for (const [id, k] of Object.entries({
      jobTitle: "project",
      jobVersion: "version",
      guide: "instructions",
      jobOwner: "owner",
      choices: "choices",
    }))
      el(id).oninput = () => {
        job[k] =
          id === "choices"
            ? el(id)
                .value.split(",")
                .map((x) => x.trim())
            : el(id).value;
        changed();
      };
    el("wording").oninput = () => {
      item.prompt = el("wording").value;
      changed();
    };
    el("omit").onchange = () => {
      item.omit = el("omit").checked;
      changed();
      labelsPage();
    };
    attachPager(job.items);
    bind("freezeLabels", () => {
      const candidate = {
        ...job,
        owner: job.owner.trim(),
        batch: Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
      };
      if (!candidate.owner) throw Error("Enter your name");
      L.assignment(candidate);
      job = candidate;
      mode = "vote";
      position = 0;
      changed();
      labelsPage();
    });
    return;
  }
  const pack = L.assignment(job);
  body.innerHTML =
    '<div class="row"><small>' +
    esc(job.project) +
    " / " +
    esc(job.version) +
    " · " +
    esc(job.owner) +
    " · " +
    answered +
    " of " +
    tasks.length +
    " labeled</small>" +
    button("switchMode", mode === "vote" ? "Compare" : "My labels") +
    '<details id="exchange"><summary>Share & import</summary><div class="row">' +
    button("sharePack", "Blank assignment") +
    button("returnVotes", "My votes") +
    button("importVotes", "Import votes") +
    '<input type="file" id="voteFiles" hidden multiple accept=".json"></div><small>Share the blank file. Each reviewer returns My votes. Keep Save JSON private.</small><div class="row">' +
    field("aiName", "AI reviewer", aiName) +
    '<label>Tasks<select id="chunk">' +
    Array.from(
      { length: Math.ceil(tasks.length / 25) },
      (_, i) =>
        '<option value="' +
        25 * i +
        '">' +
        (25 * i + 1) +
        "–" +
        Math.min(tasks.length, 25 * i + 25) +
        "</option>",
    ).join("") +
    "</select></label>" +
    button("aiCopy", "Copy AI prompt") +
    '</div><textarea id="aiResult" rows="3" placeholder="Paste returned votes JSON" aria-label="AI votes"></textarea>' +
    button("acceptAI", "Import AI votes") +
    '</details></div><div id="queue"></div>';
  bind("switchMode", () => {
    mode = mode === "vote" ? "compare" : "vote";
    position = 0;
    filter = "all";
    labelsPage();
  });
  bind("sharePack", () => downloadFile(pack, "assignment"));
  el("returnVotes").disabled = !answered;
  bind("returnVotes", () => downloadFile(my, "votes"));
  bind("importVotes", () => el("voteFiles").click());
  const imports = (ballots) => {
    let next = job;
    for (const b of ballots) {
      if (b.name?.trim() === job.owner)
        throw Error("Reviewer name already used by you");
      next = L.merge(next, b);
    }
    job = next;
    changed();
    mode = "compare";
    filter = "all";
    position = 0;
    labelsPage();
    statusText("Votes imported");
  };
  el("voteFiles").onchange = safe(async (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    imports(await Promise.all(files.map(readLabels)));
  });
  el("chunk").value = String(aiStart);
  el("chunk").onchange = () => (aiStart = +val("chunk"));
  el("aiName").oninput = () => (aiName = val("aiName"));
  bind("aiCopy", async () => {
    const text = L.aiPrompt(job, aiName, aiStart);
    try {
      await navigator.clipboard.writeText(text);
      statusText("Prompt copied. Use an approved model.");
    } catch {
      el("aiResult").value = text;
      el("aiResult").select();
      statusText("Copy the selected prompt, then replace it with votes.");
    }
  });
  bind("acceptAI", () => {
    const ballot = JSON.parse(val("aiResult"));
    if (ballot.kind !== "AI" || ballot.name !== aiName)
      throw Error("Check AI reviewer name and kind");
    imports([ballot]);
  });
  if (mode === "vote") {
    const item = tasks[position],
      previous = my?.votes.find((v) => v.id === item.id);
    el("queue").innerHTML =
      '<progress max="' +
      tasks.length +
      '" value="' +
      answered +
      '"></progress><p>' +
      esc(job.instructions) +
      "</p>" +
      pager(tasks, position) +
      '<article><div class="ticket">' +
      esc(item.prompt) +
      '</div><div class="row">' +
      job.choices
        .map((x, i) =>
          button("vote" + i, i + 1 + "　" + esc(x), x === previous?.label),
        )
        .join("") +
      '</div><label>Reason · optional<input id="reason" value="' +
      esc(previous?.note ?? "") +
      '"></label></article>';
    attachPager(tasks);
    job.choices.forEach((label, i) =>
      bind("vote" + i, () => {
        const mine = my ?? {
          format: "votes/1",
          name: job.owner,
          kind: "Human",
          batch: job.batch,
          votes: [],
        };
        if (!my) job.reviewers.push(mine);
        mine.votes = mine.votes.filter((v) => v.id !== item.id);
        mine.votes.push({ id: item.id, label, note: val("reason") });
        job.final = job.final.filter((v) => v.id !== item.id);
        const seen = new Set(mine.votes.map((v) => v.id));
        const next = tasks.findIndex((t, k) => k > position && !seen.has(t.id));
        position =
          next >= 0
            ? next
            : Math.max(
                0,
                tasks.findIndex((t) => !seen.has(t.id)),
              );
        changed();
        labelsPage();
        if (seen.size === tasks.length)
          statusText("Complete. Return My votes or compare labels.");
      }),
    );
  } else compareLabels(tasks);
}
function pager(items, i) {
  return (
    '<div class="row">' +
    button("prevItem", "Previous") +
    '<label>Task<input aria-label="Task number" id="jump" type="number" min="1" max="' +
    items.length +
    '" value="' +
    (i + 1) +
    '"></label><small> / ' +
    items.length +
    "</small>" +
    button("nextItem", "Next") +
    "</div>"
  );
}
function attachPager(items) {
  el("prevItem").disabled = position === 0;
  el("nextItem").disabled = position === items.length - 1;
  bind("prevItem", () => {
    position--;
    labelsPage();
  });
  bind("nextItem", () => {
    position++;
    labelsPage();
  });
  el("jump").onchange = () => {
    position = Math.min(
      items.length - 1,
      Math.max(0, Math.floor(+val("jump")) - 1),
    );
    labelsPage();
  };
}
function compareLabels(tasks) {
  const pairs = L.pairs(job);
  const voters = job.reviewers.map((r) => ({
    ...r,
    lookup: new Map(r.votes.map((v) => [v.id, v])),
  }));
  const votes = (t) =>
    voters.map((v) => v.lookup.get(t.id)?.label).filter(Boolean);
  const complete = new Map(job.final.map((v) => [v.id, v.label]));
  const conflicts = tasks.filter((t) => unique(votes(t)).length > 1);
  const queue =
    filter === "conflicts"
      ? conflicts
      : filter === "pending"
        ? tasks.filter((t) => !complete.has(t.id))
        : tasks;
  position = Math.min(position, Math.max(0, queue.length - 1));
  const item = queue[position];
  const agree = tasks.filter(
    (t) =>
      !complete.has(t.id) &&
      voters.filter((v) => v.kind === "Human" && v.lookup.has(t.id)).length >=
        2 &&
      unique(votes(t)).length === 1,
  );
  el("queue").innerHTML =
    (pairs.length
      ? table(
          ["Reviewers", "Matches", "Agreement"],
          pairs.map((p) => [
            esc(p.a + " × " + p.b),
            p.equal + " / " + p.shared,
            p.shared ? pct(p.equal / p.shared) : "—",
          ]),
        )
      : "<p>Import another reviewer’s votes to measure agreement.</p>") +
    '<div class="row"><label>Show<select id="labelFilter"><option value="all">All tasks</option><option value="conflicts">Disagreements (' +
    conflicts.length +
    ')</option><option value="pending">Unresolved (' +
    (tasks.length - complete.size) +
    ")</option></select></label>" +
    (agree.length
      ? button("consensus", "Accept unanimous · " + agree.length)
      : "") +
    "<small>" +
    complete.size +
    " / " +
    tasks.length +
    " resolved</small></div>" +
    (item
      ? pager(queue, position) +
        '<article><div class="ticket">' +
        esc(item.prompt) +
        "</div>" +
        table(
          ["Reviewer", "Type", "Label", "Reason"],
          voters.map((v) => [
            esc(v.name),
            v.kind,
            esc(v.lookup.get(item.id)?.label ?? "—"),
            esc(v.lookup.get(item.id)?.note ?? ""),
          ]),
        ) +
        '<div class="row"><small>Final label</small>' +
        [...job.choices, ""]
          .map((x, i) =>
            button(
              "resolve" + i,
              esc(x || "Exclude"),
              complete.get(item.id) === x,
            ),
          )
          .join("") +
        "</div></article>"
      : "<p>No matching tasks.</p>") +
    (complete.size === tasks.length
      ? '<div class="row">' +
        button("publishSet", "Export approved dataset", true) +
        "</div>"
      : "");
  el("labelFilter").value = filter;
  el("labelFilter").onchange = () => {
    filter = val("labelFilter");
    position = 0;
    labelsPage();
  };
  if (agree.length)
    bind("consensus", () => {
      for (const t of agree) job.final.push({ id: t.id, label: votes(t)[0] });
      changed();
      labelsPage();
    });
  if (item) {
    attachPager(queue);
    [...job.choices, ""].forEach((label, i) =>
      bind("resolve" + i, () => {
        job.final = job.final.filter((v) => v.id !== item.id);
        job.final.push({ id: item.id, label });
        if (filter !== "pending" && position < queue.length - 1) position++;
        changed();
        labelsPage();
      }),
    );
  }
  if (complete.size === tasks.length)
    bind("publishSet", () => {
      const w = L.approved(job);
      downloadFile(w, "approved");
      statusText("Import approved.json under Datasets → Private snapshot.");
    });
}
document.addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest("input,textarea,select,dialog") ||
    document.querySelector("dialog[open]")
  )
    return;
  if (/^[1-9]$/.test(e.key) && el("vote0")) {
    e.preventDefault();
    el("vote" + (+e.key - 1))?.click();
  }
});
