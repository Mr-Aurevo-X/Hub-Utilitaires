import { apiNs, esc, confirmMutator } from "./_hub_util.js";

const SEGS = [
  { id: "capture", label: "Capture", ns: "mediakit.capture", app: "Capture" },
  { id: "imgbatch", label: "ImgBatch", ns: "mediakit.imgbatch", app: "ImgBatch" },
  { id: "colorpicker", label: "ColorPicker", ns: "mediakit.colorpicker", app: "ColorPicker" },
  { id: "fontmanager", label: "FontManager", ns: "mediakit.fontmanager" },
  { id: "monitorinfo", label: "MonitorInfo", ns: "mediakit.monitorinfo" },
  { id: "audiodevice", label: "AudioDevice", ns: "mediakit.audiodevice" },
  { id: "wallpaperpick", label: "WallpaperPick", ns: "mediakit.wallpaperpick" },
];

export async function mount(root) {
  root.innerHTML = `
    <div class="hub-module-panel">
      <header class="hub-page-header">
        <h1>MediaKit</h1>
        <p>Capture · Img · Color · Font · Monitor · Audio · Wallpaper</p>
      </header>
      <div class="hub-module-apps" id="mkSegs" style="margin-bottom:.75rem;flex-wrap:wrap;display:flex;gap:.35rem"></div>
      <div id="mkBody" class="hub-skel kpi" style="min-height:12rem"></div>
      <p class="hub-status" id="mkStatus"></p>
    </div>`;

  const segs = root.querySelector("#mkSegs");
  const body = root.querySelector("#mkBody");
  const status = root.querySelector("#mkStatus");

  segs.innerHTML = SEGS.map(
    (s) => `<button type="button" class="hub-btn" data-seg="${esc(s.id)}">${esc(s.label)}</button>`
  ).join("");

  async function showThin(seg) {
    const api = apiNs(seg.ns);
    body.classList.remove("hub-skel", "kpi");
    const st = api?.status ? await api.status() : { note: "Fenêtre dédiée" };
    body.innerHTML = `
      <p class="hub-note">${esc(st.note || "Fusion partielle — fenêtre dédiée.")}</p>
      <div class="hub-module-apps" style="margin-top:.75rem">
        <button type="button" class="hub-btn accent" id="btnOpen">Fenêtre ${esc(seg.label)}</button>
      </div>`;
    body.querySelector("#btnOpen")?.addEventListener("click", async () => {
      const r = api?.open_dedicated
        ? await api.open_dedicated()
        : await apiNs("mediakit")?.open_app(seg.app || seg.label);
      status.textContent = r?.ok ? `${seg.label} lancé` : r?.error || "Échec";
    });
    status.textContent = "";
  }

  async function showMonitors() {
    const api = apiNs("mediakit.monitorinfo");
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const res = await api.list_monitors();
    body.classList.remove("hub-skel", "kpi");
    const rows = res?.monitors || [];
    body.innerHTML = `
      <div class="hub-module-apps" style="margin-bottom:.5rem">
        <button type="button" class="hub-btn accent" id="btnDedicated">Fenêtre MonitorInfo</button>
      </div>
      <table style="width:100%;font-size:.85rem"><thead>
        <tr><th>#</th><th>Device</th><th>Résolution</th><th>DPI</th><th>Primary</th></tr>
      </thead><tbody id="monRows"></tbody></table>`;
    const tb = body.querySelector("#monRows");
    rows.forEach((m) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${esc(m.index)}</td><td>${esc(m.friendlyName || m.deviceName)}</td>
        <td>${esc(m.width)}×${esc(m.height)}</td><td>${esc(m.scalePercent != null ? m.scalePercent + "%" : "—")}</td>
        <td>${m.primary ? "★" : ""}</td>`;
      tb.appendChild(tr);
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "MonitorInfo lancé" : r?.error || "Échec";
    });
    status.textContent = res?.ok ? `${res.count || rows.length} moniteur(s)` : res?.error || "Échec";
  }

  async function showAudio() {
    const api = apiNs("mediakit.audiodevice");
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const res = await api.list_devices();
    body.classList.remove("hub-skel", "kpi");
    const rows = res?.devices || [];
    body.innerHTML = `
      <div class="hub-module-apps" style="margin-bottom:.5rem;display:flex;gap:.35rem">
        <button type="button" class="hub-btn" id="btnMmsys">mmsys.cpl</button>
        <button type="button" class="hub-btn accent" id="btnDedicated">Fenêtre AudioDevice</button>
      </div>
      <table style="width:100%;font-size:.85rem"><thead><tr><th>Nom</th><th>Status</th><th>Fabricant</th></tr></thead>
      <tbody id="auRows"></tbody></table>`;
    const tb = body.querySelector("#auRows");
    rows.forEach((d) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${esc(d.Name)}</td><td>${esc(d.Status)}</td><td>${esc(d.Manufacturer)}</td>`;
      tb.appendChild(tr);
    });
    body.querySelector("#btnMmsys")?.addEventListener("click", async () => {
      const r = await api.open_mmsys();
      status.textContent = r?.ok ? "Panneau son ouvert" : r?.error || "Échec";
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "AudioDevice lancé" : r?.error || "Échec";
    });
    status.textContent = res?.ok ? `${res.count || rows.length} périphérique(s)` : res?.error || "Échec";
  }

  async function showFonts() {
    const api = apiNs("mediakit.fontmanager");
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const res = await api.list_fonts(200);
    body.classList.remove("hub-skel", "kpi");
    const rows = res?.fonts || [];
    body.innerHTML = `
      <div class="hub-module-apps" style="margin-bottom:.5rem">
        <button type="button" class="hub-btn accent" id="btnDedicated">Fenêtre FontManager</button>
      </div>
      <table style="width:100%;font-size:.8rem"><thead><tr><th>Nom</th><th>Ko</th><th>Ext</th></tr></thead>
      <tbody id="ftRows"></tbody></table>`;
    const tb = body.querySelector("#ftRows");
    rows.slice(0, 120).forEach((f) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${esc(f.name)}</td><td>${esc(f.sizeKb)}</td><td>${esc(f.ext)}</td>`;
      tb.appendChild(tr);
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "FontManager lancé" : r?.error || "Échec";
    });
    status.textContent = res?.ok ? `${res.count || rows.length} polices (aperçu)` : res?.error || "Échec";
  }

  async function showWallpaper() {
    const api = apiNs("mediakit.wallpaperpick");
    body.classList.add("hub-skel", "kpi");
    body.innerHTML = "";
    const hist = await api.get_history();
    body.classList.remove("hub-skel", "kpi");
    const items = hist?.history || [];
    body.innerHTML = `
      <p class="hub-note">Changer le fond d'écran · ConfirmGate</p>
      <div class="hub-module-apps" style="margin-bottom:.5rem;display:flex;gap:.35rem;flex-wrap:wrap;align-items:center">
        <input id="wpPath" placeholder="C:\\chemin\\image.jpg" style="min-width:18rem;flex:1"/>
        <button type="button" class="hub-btn accent" id="wpSet">Appliquer</button>
        <button type="button" class="hub-btn" id="btnDedicated">Fenêtre WallpaperPick</button>
      </div>
      <ul id="wpHist" style="list-style:none;padding:0;font-size:.85rem"></ul>`;
    const ul = body.querySelector("#wpHist");
    items.forEach((h) => {
      const li = document.createElement("li");
      li.style.cssText = "display:flex;gap:.5rem;align-items:center;margin:.35rem 0";
      li.innerHTML = `<code style="flex:1">${esc(h.path)}</code>
        <button type="button" class="hub-btn" data-path="${esc(h.path)}">Réappliquer</button>`;
      ul.appendChild(li);
    });
    async function apply(path) {
      const payload = { path };
      const c = await confirmMutator(
        "mediakit.wallpaperpick",
        "set_wallpaper",
        payload,
        `Appliquer le fond d'écran ?\n${path}`
      );
      if (!c.ok) return;
      const r = await api.set_wallpaper(path, c.token);
      status.textContent = r.ok ? "Fond d'écran appliqué" : r.error || "Échec";
      if (r.ok) showWallpaper();
    }
    body.querySelector("#wpSet")?.addEventListener("click", () => {
      const path = body.querySelector("#wpPath")?.value?.trim() || "";
      if (!path) {
        status.textContent = "Chemin requis";
        return;
      }
      apply(path);
    });
    ul.addEventListener("click", (ev) => {
      const t = ev.target;
      if (!(t instanceof HTMLElement) || !t.dataset.path) return;
      apply(t.dataset.path);
    });
    body.querySelector("#btnDedicated")?.addEventListener("click", async () => {
      const r = await api.open_dedicated();
      status.textContent = r?.ok ? "WallpaperPick lancé" : r?.error || "Échec";
    });
    status.textContent = hist?.ok ? `${items.length} dans l'historique` : hist?.error || "";
  }

  async function show(id) {
    const seg = SEGS.find((s) => s.id === id) || SEGS[0];
    segs.querySelectorAll("[data-seg]").forEach((b) => b.classList.toggle("accent", b.dataset.seg === seg.id));
    if (seg.id === "monitorinfo") return showMonitors();
    if (seg.id === "audiodevice") return showAudio();
    if (seg.id === "fontmanager") return showFonts();
    if (seg.id === "wallpaperpick") return showWallpaper();
    return showThin(seg);
  }

  segs.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-seg]");
    if (!btn) return;
    show(btn.dataset.seg);
  });

  await show("monitorinfo");
}
