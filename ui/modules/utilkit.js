import { apiNs, esc, confirmMutator } from "./_hub_util.js";

const SEGS = [
  { id: "textlab", label: "TextLab", ns: "utilkit.textlab" },
  { id: "clipboard", label: "ClipBoard", ns: "utilkit.clipboard", app: "ClipBoard" },
  { id: "linkkit", label: "LinkKit", ns: "utilkit.linkkit", app: "LinkKit" },
  { id: "passgen", label: "PassGen", ns: "utilkit.passgen" },
  { id: "tradx", label: "Trad-X", ns: "utilkit.tradx", app: "Trad-X" },
  { id: "pdfkit", label: "PdfKit", ns: "utilkit.pdfkit", app: "PdfKit" },
  { id: "ziptools", label: "ZipTools", ns: "utilkit.ziptools", app: "ZipTools" },
  { id: "renamer", label: "Renamer", ns: "utilkit.renamer", app: "Renamer" },
  { id: "inboxsort", label: "InboxSort", ns: "utilkit.inboxsort", app: "InboxSort" },
  { id: "focusblock", label: "FocusBlock", ns: "utilkit.focusblock" },
  { id: "hotkeylist", label: "HotkeyList", ns: "utilkit.hotkeylist" },
];

export async function mount(root) {
  root.innerHTML = `
    <div class="hub-module-panel">
      <header class="hub-page-header">
        <h1>UtilKit</h1>
        <p>Text · Clip · Link · Pass · Trad · Pdf · Zip · Rename · Inbox · Focus · Hotkeys</p>
      </header>
      <div class="hub-module-apps" id="ukSegs" style="margin-bottom:.75rem;flex-wrap:wrap;display:flex;gap:.35rem"></div>
      <div id="ukBody" class="hub-skel kpi" style="min-height:12rem"></div>
      <p class="hub-status" id="ukStatus"></p>
    </div>`;

  const segs = root.querySelector("#ukSegs");
  const body = root.querySelector("#ukBody");
  const status = root.querySelector("#ukStatus");

  segs.innerHTML = SEGS.map(
    (s) => `<button type="button" class="hub-btn" data-seg="${esc(s.id)}">${esc(s.label)}</button>`
  ).join("");

  async function showThin(seg) {
    const api = apiNs(seg.ns);
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const st = api?.status ? await api.status() : { ok: true, note: "Fenêtre dédiée" };
    body.classList.remove("hub-skel", "kpi");
    body.innerHTML = `
      <p class="hub-note">${esc(st.note || "Fusion partielle — fenêtre dédiée recommandée.")}</p>
      <div class="hub-module-apps" style="margin-top:.75rem">
        <button type="button" class="hub-btn accent" id="btnOpen">Fenêtre ${esc(seg.label)}</button>
      </div>`;
    body.querySelector("#btnOpen")?.addEventListener("click", async () => {
      const r = api?.open_dedicated
        ? await api.open_dedicated()
        : await apiNs("utilkit")?.open_app(seg.app || seg.label);
      status.textContent = r?.ok ? `${seg.label} lancé` : r?.error || "Échec";
    });
    status.textContent = st.inProcess === false ? "Launch-only" : "";
  }

  async function showTextLab() {
    const api = apiNs("utilkit.textlab");
    body.classList.remove("hub-skel", "kpi");
    body.innerHTML = `
      <div class="hub-module-apps" style="margin-bottom:.5rem;display:flex;gap:.35rem;flex-wrap:wrap">
        <button type="button" class="hub-btn accent" id="btnUuid">UUID v4</button>
        <button type="button" class="hub-btn" id="btnPretty">Pretty JSON</button>
        <button type="button" class="hub-btn" id="btnB64">Base64 encode</button>
        <button type="button" class="hub-btn" id="btnDedicated">Fenêtre TextLab</button>
      </div>
      <textarea id="tlIn" rows="6" style="width:100%;font-family:var(--font-mono,monospace);font-size:.85rem" placeholder="Texte / JSON…"></textarea>
      <pre id="tlOut" style="margin-top:.5rem;font-size:.8rem;white-space:pre-wrap"></pre>`;
    const out = body.querySelector("#tlOut");
    const input = () => body.querySelector("#tlIn")?.value || "";
    body.querySelector("#btnUuid")?.addEventListener("click", async () => {
      const r = await api.new_uuid(4);
      out.textContent = r?.ok ? r.uuid || r.value || JSON.stringify(r) : r?.error || "Échec";
    });
    body.querySelector("#btnPretty")?.addEventListener("click", async () => {
      const r = await api.pretty(input());
      out.textContent = r?.ok ? r.text || r.result || JSON.stringify(r, null, 2) : r?.error || "Échec";
    });
    body.querySelector("#btnB64")?.addEventListener("click", async () => {
      const r = await api.b64_encode(input());
      out.textContent = r?.ok ? r.text || r.result || JSON.stringify(r) : r?.error || "Échec";
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "TextLab lancé" : r?.error || "Échec";
    });
    status.textContent = "TextLab in-process";
  }

  async function showPassGen() {
    const api = apiNs("utilkit.passgen");
    body.classList.remove("hub-skel", "kpi");
    body.innerHTML = `
      <div class="hub-module-apps" style="margin-bottom:.5rem;display:flex;gap:.35rem;flex-wrap:wrap;align-items:center">
        <label>Longueur <input id="pgLen" type="number" value="20" min="4" max="128" style="width:4rem"/></label>
        <button type="button" class="hub-btn accent" id="btnGen">Générer</button>
        <button type="button" class="hub-btn" id="btnPhrase">Passphrase</button>
        <button type="button" class="hub-btn" id="btnDedicated">Fenêtre PassGen</button>
      </div>
      <pre id="pgOut" style="font-size:.9rem;white-space:pre-wrap"></pre>`;
    const out = body.querySelector("#pgOut");
    async function gen(mode) {
      const length = +body.querySelector("#pgLen")?.value || 20;
      const r = await api.generate(mode, length, 1);
      if (!r?.ok) {
        out.textContent = r?.error || "Échec";
        return;
      }
      out.textContent = `${r.password}\n\nentropie ≈ ${r.entropyBits} bits · ${r.strength}`;
      status.textContent = `mode=${r.mode}`;
    }
    body.querySelector("#btnGen")?.addEventListener("click", () => gen("password"));
    body.querySelector("#btnPhrase")?.addEventListener("click", () => gen("passphrase"));
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "PassGen lancé" : r?.error || "Échec";
    });
    status.textContent = "PassGen in-process";
  }

  async function showFocus() {
    const api = apiNs("utilkit.focusblock");
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const cfgRes = await api.get_config();
    body.classList.remove("hub-skel", "kpi");
    const cfg = cfgRes?.config || {};
    const domains = (cfg.domains || []).join("\n");
    body.innerHTML = `
      <p class="hub-note">Blocage hosts · ConfirmGate obligatoire</p>
      <div style="display:flex;gap:.75rem;flex-wrap:wrap;margin:.5rem 0">
        <label>Work (min) <input id="fbWork" type="number" value="${esc(cfg.workMin ?? 25)}" style="width:4rem"/></label>
        <label>Break (min) <input id="fbBreak" type="number" value="${esc(cfg.breakMin ?? 5)}" style="width:4rem"/></label>
        <strong>${cfgRes?.blocked ? "BLOQUÉ" : "inactif"}</strong>
      </div>
      <textarea id="fbDom" rows="6" style="width:100%;font-family:var(--font-mono,monospace);font-size:.85rem">${esc(domains)}</textarea>
      <div class="hub-module-apps" style="margin-top:.5rem;display:flex;gap:.35rem;flex-wrap:wrap">
        <button type="button" class="hub-btn" id="fbSave">Sauver config</button>
        <button type="button" class="hub-btn accent" id="fbOn">Activer blocage</button>
        <button type="button" class="hub-btn" id="fbOff">Désactiver</button>
        <button type="button" class="hub-btn" id="btnDedicated">Fenêtre FocusBlock</button>
      </div>`;
    body.querySelector("#fbSave")?.addEventListener("click", async () => {
      const workMin = +body.querySelector("#fbWork")?.value || 25;
      const breakMin = +body.querySelector("#fbBreak")?.value || 5;
      const domainsList = (body.querySelector("#fbDom")?.value || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = { workMin, breakMin, domains: domainsList };
      const c = await confirmMutator("utilkit.focusblock", "set_config", payload, "Enregistrer la config FocusBlock ?");
      if (!c.ok) return;
      const r = await api.set_config(workMin, breakMin, domainsList, c.token);
      status.textContent = r.ok ? "Config sauvée" : r.error || "Échec";
      if (r.ok) showFocus();
    });
    body.querySelector("#fbOn")?.addEventListener("click", async () => {
      const c = await confirmMutator(
        "utilkit.focusblock",
        "enable_block",
        {},
        "Activer le blocage hosts (écrit dans hosts) ?"
      );
      if (!c.ok) return;
      const r = await api.enable_block(c.token);
      status.textContent = r.ok ? `Bloqué (${r.count} domaines)` : r.error || "Échec";
      if (r.ok) showFocus();
    });
    body.querySelector("#fbOff")?.addEventListener("click", async () => {
      const c = await confirmMutator(
        "utilkit.focusblock",
        "disable_block",
        {},
        "Retirer le bloc FocusBlock du fichier hosts ?"
      );
      if (!c.ok) return;
      const r = await api.disable_block(c.token);
      status.textContent = r.ok ? "Blocage désactivé" : r.error || "Échec";
      if (r.ok) showFocus();
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "FocusBlock lancé" : r?.error || "Échec";
    });
    status.textContent = cfgRes?.ok ? "FocusBlock in-process" : cfgRes?.error || "";
  }

  async function showHotkeys() {
    const api = apiNs("utilkit.hotkeylist");
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const res = await api.list_hotkeys();
    body.classList.remove("hub-skel", "kpi");
    const rows = res?.hotkeys || [];
    body.innerHTML = `
      <div class="hub-module-apps" style="margin-bottom:.5rem">
        <button type="button" class="hub-btn accent" id="btnDedicated">Fenêtre HotkeyList</button>
      </div>
      <table style="width:100%;font-size:.8rem"><thead><tr><th>Combo</th><th>Action</th><th>Source</th></tr></thead>
      <tbody id="hkRows"></tbody></table>
      <p class="hub-note" style="margin-top:.5rem">${esc(res?.limitation || "")}</p>`;
    const tb = body.querySelector("#hkRows");
    rows.slice(0, 80).forEach((h) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><code>${esc(h.combo)}</code></td><td>${esc(h.actionFr || h.action)}</td><td>${esc(h.source)}</td>`;
      tb.appendChild(tr);
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "HotkeyList lancé" : r?.error || "Échec";
    });
    status.textContent = res?.ok ? `${res.count || rows.length} raccourcis` : res?.error || "Échec";
  }

  async function show(id) {
    const seg = SEGS.find((s) => s.id === id) || SEGS[0];
    segs.querySelectorAll("[data-seg]").forEach((b) => b.classList.toggle("accent", b.dataset.seg === seg.id));
    if (seg.id === "textlab") return showTextLab();
    if (seg.id === "passgen") return showPassGen();
    if (seg.id === "focusblock") return showFocus();
    if (seg.id === "hotkeylist") return showHotkeys();
    return showThin(seg);
  }

  segs.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-seg]");
    if (!btn) return;
    show(btn.dataset.seg);
  });

  await show("passgen");
}
