let reference = "";
const trophy = `<svg aria-hidden="true" viewBox="0 0 124 102" width="114" fill="#ffcd49" stroke="#18171c" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
<g transform="rotate(10 62 50)">
<path d="M37 20H15Q16 49 43 48M87 20H109Q108 49 81 48" fill="none" stroke-width="6"/>
<path d="M57 56V74L43 81H81L67 74V56Z"/><path d="M32 10H92Q92 63 62 63T32 10Z"/>
<rect x="28" y="7" width="68" height="9" rx="4"/><rect x="39" y="81" width="46" height="12" rx="3" fill="#bb9aff"/>
<path d="M52 29v5M72 29v5M54 42q8 11 16 0" fill="none"/>
<path d="M40 23l3 13" stroke="white"/></g>
<path d="M14 54l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM105 64l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#cefa65"/></svg>`;

function disclosure(label, value) {
  return `<details class="proof"><summary>${label}</summary><pre>${esc(value ?? "Not recorded")}</pre></details>`;
}
function attempt(r, inline = false) {
  const e = r.evidence;
  const body = `
    ${disclosure("Prompt", e?.prompt)}
    <p><b>Expected</b> · ${esc(e?.expected ?? "Not recorded")}</p>
    ${disclosure("Actual answer", e?.answer)}
    ${disclosure("Structured result", JSON.stringify(e?.result, null, 2))}
    ${e?.diff ? `<a href="${esc(e.diff)}" target="_blank" rel="noopener noreferrer">GitHub diff ↗</a>` : ""}
    `;
  return inline
    ? body
    : `<details class="trial"><summary>${esc(r.task)}</summary>${body}</details>`;
}
function change(value, base, format, higher = false) {
  if (value == null || base == null) return "";
  const d = value - base;
  if (!d) return "<small>Unchanged</small>";
  return `<small class="${d > 0 === higher ? "good" : "bad"}">${d > 0 ? "+" : "−"}${format(Math.abs(d))}</small>`;
}
function sources(runs, row) {
  const evidence = runs
    .filter((r) => r.model === row.model)
    .map((r) => r.evidence);
  const links = unique(evidence.map((e) => e?.diff));
  const diff = links.length === 1 && links[0];
  const prompt = evidence.some((e) => e?.instruction);
  return `<div class="sources">
    ${prompt ? `<button data-prompt="${row.id}" aria-haspopup="dialog">Prompt</button>` : ""}
    ${diff ? `<a href="${esc(diff)}" target="_blank" rel="noopener noreferrer">GitHub diff ↗</a>` : ""}
  </div>`;
}
function standings(rows, models, suites, runs, picker, controls, select) {
  const base =
    rows.find((r) => r.model === reference) ?? rows.find((r) => r.id === 0);
  const calls = (x) => (x == null ? "—" : +x.toFixed(2));
  const metric = (r, k, label, fmt) => `<div><span>${label}</span>${fmt(r[k])}
    ${r === base ? "" : change(r[k], base[k], fmt)}</div>`;
  const cases = suites.flatMap((s) =>
    unique(s.runs.map((r) => r.task))
      .filter((t) => !task || t === task)
      .map((t) => ({ s, t })),
  );
  return `<div class="hero"><div><h1>${esc(data.title)}</h1>
    <div class="meta">${esc(data.label)} · ${cases.length} cases · ${runs.length} runs</div></div>${trophy}</div>
    <div class="filters">${picker}${controls}
      <label>Baseline <select id="reference">${options(models, base.model)}</select></label>
      <label>Sort by ${select("sort", ["Score", "Cost", "Latency"], order, "Sort")}</label>
      <button id="breakdown">Breakdown ↗</button></div>
    <section class="sheet" aria-label="Standings">
      <div class="line headings"><div>Variant</div><div>Quality</div><div>Cost / run</div><div>Tool calls</div><div>Latency</div></div>
      ${rows
        .map(
          (r, i) => `<div class="line">
        <div class="variant"><b>${i + 1}</b><div><button data-variant="${r.id}">${esc(r.model)}${r === base ? "<small>Baseline</small>" : ""}</button>${sources(runs, r)}</div></div>
        <div><span>Quality</span>${pct(r.score)} ${r === base ? "" : change(r.score, base.score, (x) => +(100 * x).toFixed(1) + " pp", true)}
        ${r.score == null ? "" : `<div class="track"><i style="width:${100 * r.score}%"></i></div>`}</div>
        ${metric(r, "cost", "Cost / run", usd)}${metric(r, "calls", "Tool calls", calls)}${metric(r, "time", "Latency", seconds)}
      </div>`,
        )
        .join("")}
    </section>
    <div class="caseHead"><h2 id="cases" tabindex="-1">Cases</h2>
      ${select("model", models, model, "models")}
      <label><input id="failed" type="checkbox" ${failed ? "checked" : ""}> Failures only</label></div>
    <section class="caseList">${
      cases
        .map(({ s, t }) => {
          const trials = s.runs.filter(
            (r) =>
              r.task === t &&
              (!model || r.model === model) &&
              (!failed || !r.pass),
          );
          if (!trials.length) return "";
          const misses = trials.filter((r) => !r.pass).length;
          return `<details class="case"><summary>${esc(t)} <small>${esc(s.name)}</small>
        <b class="${misses ? "bad" : "good"}">${misses ? misses + " failed" : "All passed"}</b></summary>
        ${trials
          .map(
            (
              r,
            ) => `<article><strong>${esc(r.model)}</strong> · <b class="${r.pass ? "good" : "bad"}">${r.pass ? "Pass" : "Fail"}</b>
          · ${seconds(r.ms)} · ${usd(r.usd)} · ${r.tools ?? "—"} calls
          ${r.note || !r.pass ? `<p class="${r.pass ? "" : "bad"}">${esc(r.note || "Reason not recorded")}</p>` : ""}
          ${attempt(r, true)}
        </article>`,
          )
          .join("")}</details>`;
        })
        .join("") || "<p>No matching cases.</p>"
    }</section>`;
}
function bindStandings(models, runs) {
  main.querySelectorAll("[data-prompt]").forEach(
    (b) =>
      (b.onclick = () => {
        const name = models[+b.dataset.prompt];
        const dialog = el("promptDialog");
        el("promptTitle").textContent = name;
        dialog.querySelector("pre").textContent = unique(
          runs
            .filter((r) => r.model === name)
            .map((r) => r.evidence?.instruction)
            .filter(Boolean),
        ).join("\n\n");
        dialog.showModal();
      }),
  );
  el("breakdown").onclick = () => {
    view = 4;
    model = "";
    failed = false;
    draw();
  };
  main.querySelectorAll("[data-variant]").forEach(
    (b) =>
      (b.onclick = () => {
        model = models[+b.dataset.variant];
        failed = false;
        draw();
        el("cases").focus();
        el("cases").scrollIntoView();
      }),
  );
}
