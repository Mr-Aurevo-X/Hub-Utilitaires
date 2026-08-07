/**
 * MediaKit — native DOM in-hub module (H7, no iframe).
 * Segments: Capture · ImgBatch · ColorPicker · FontManager · MonitorInfo · AudioDevice · WallpaperPick
 */
import { mountModuleShell, waitNs, esc, apiNs } from "./_in_hub.js";

const SEGMENTS = [
  { id: "capture",      label: "Capture" },
  { id: "imgbatch",     label: "ImgBatch" },
  { id: "colorpicker",  label: "ColorPicker" },
  { id: "fontmanager",  label: "FontManager" },
  { id: "monitorinfo",  label: "MonitorInfo" },
  { id: "audiodevice",  label: "AudioDevice" },
  { id: "wallpaperpick",label: "WallpaperPick" },
];

// ─── segment renderers ────────────────────────────────────────────────────────

async function renderCapture(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="margin-bottom:10px;">
        <button class="btn accent" id="capFull">📷 Capture plein écran</button>
        <button class="btn" id="capRegion">✂ Capture région</button>
        <button class="btn ghost" id="capCopyClip" disabled style="margin-left:auto;">📋 Copier</button>
      </div>
      <div id="capPreview" style="min-height:120px;display:flex;align-items:center;justify-content:center;background:var(--bg0);border-radius:12px;border:1px solid var(--border);overflow:hidden;">
        <span style="color:var(--muted);font-size:0.84rem;">Aucune capture</span>
      </div>
      <div id="capMeta" class="meta" style="margin-top:6px;"></div>
    </div>`;

  let lastCapturePath = null;
  const previewEl = body.querySelector("#capPreview");
  const metaEl = body.querySelector("#capMeta");
  const copyBtn = body.querySelector("#capCopyClip");

  function showCapture(res) {
    if (!res?.ok) { setStatus("Erreur: "+(res?.error||"?"), "error"); return; }
    if (res.cancelled) { setStatus("Annulé"); return; }
    lastCapturePath = res.path || null;
    copyBtn.disabled = !lastCapturePath;
    const url = res.data_url || (res.url ? res.url : null);
    if (url) {
      previewEl.innerHTML = `<img src="${esc(url)}" style="max-width:100%;max-height:280px;object-fit:contain;" alt="Capture"/>`;
    } else {
      previewEl.innerHTML = `<span style="color:var(--ok,#3dd68c);font-size:0.88rem;">✓ Capture enregistrée</span>`;
    }
    metaEl.textContent = [
      res.width && res.height ? `${res.width}×${res.height}` : "",
      res.path ? res.path.split(/[/\\]/).pop() : "",
    ].filter(Boolean).join(" · ");
    setStatus("");
  }

  body.querySelector("#capFull").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("Capture plein écran…");
    try { showCapture(await api.capture_screen()); } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#capRegion").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("Sélectionnez une région…");
    try { showCapture(await api.capture_region()); } catch (e) { setStatus(String(e), "error"); }
  });

  copyBtn.addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    if (!api || !lastCapturePath) return;
    setStatus("Copie dans le presse-papiers…");
    try {
      const res = await api.copy_to_clipboard(lastCapturePath);
      setStatus(res?.ok ? "Image copiée ✓" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderImgBatch(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px;">
        <button class="btn" id="ibPickFiles">🖼 Sélectionner images</button>
        <span id="ibFileCount" class="meta">0 fichier(s)</span>
        <button class="btn" id="ibPickDest" style="margin-left:auto;">📁 Dossier sortie</button>
        <span id="ibDestName" class="meta">—</span>
      </div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Format
          <select id="ibFormat">
            <option value="">Conserver</option>
            <option value="png">PNG</option>
            <option value="jpg">JPEG</option>
            <option value="webp">WebP</option>
          </select>
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Qualité
          <input id="ibQuality" type="number" min="10" max="100" value="85" style="width:62px;"/>
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Max px
          <input id="ibMaxPx" type="number" min="0" max="8000" value="0" placeholder="(libre)" style="width:80px;"/>
        </label>
        <button class="btn accent" id="ibProcess">⚡ Traiter</button>
      </div>
      <div id="ibProgress" class="meta"></div>
    </div>`;

  let selectedPaths = [];
  let destPath = "";

  body.querySelector("#ibPickFiles").addEventListener("click", async () => {
    const api = apiNs("mediakit.imgbatch");
    if (!api?.pick_files) { setStatus("API indisponible", "error"); return; }
    const r = await api.pick_files();
    if (r?.ok && r.paths?.length) {
      selectedPaths = r.paths;
      body.querySelector("#ibFileCount").textContent = `${selectedPaths.length} fichier(s)`;
    }
  });

  body.querySelector("#ibPickDest").addEventListener("click", async () => {
    const api = apiNs("mediakit.imgbatch");
    if (!api?.pick_dest_folder) { setStatus("API indisponible", "error"); return; }
    const r = await api.pick_dest_folder();
    if (r?.ok && r.path) { destPath = r.path; body.querySelector("#ibDestName").textContent = destPath.split(/[/\\]/).pop(); }
  });

  body.querySelector("#ibProcess").addEventListener("click", async () => {
    const api = apiNs("mediakit.imgbatch");
    if (!api?.process_images) { setStatus("API indisponible", "error"); return; }
    if (!selectedPaths.length || !destPath) { setStatus("Sélectionnez des images et un dossier de sortie", "error"); return; }
    const fmt = body.querySelector("#ibFormat").value;
    const quality = parseInt(body.querySelector("#ibQuality").value) || 85;
    const maxPx = parseInt(body.querySelector("#ibMaxPx").value) || 0;
    setStatus("Traitement…");
    try {
      const res = await api.process_images(selectedPaths, destPath, { format: fmt || null, quality, maxPx: maxPx || null });
      setStatus(res?.ok ? `${res.processed||selectedPaths.length} image(s) traitée(s)` : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderColorPicker(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="margin-bottom:12px;">
        <button class="btn accent" id="cpPick">🎯 Capturer une couleur</button>
        <button class="btn ghost" id="cpRefresh">🔄 Dernière couleur</button>
      </div>
      <div id="cpDisplay" style="display:flex;align-items:center;gap:16px;padding:12px;background:var(--bg0);border-radius:12px;border:1px solid var(--border);">
        <div id="cpSwatch" style="width:64px;height:64px;border-radius:12px;border:1px solid var(--border);flex-shrink:0;background:#888;"></div>
        <div id="cpValues" style="display:flex;flex-direction:column;gap:6px;flex:1;"></div>
      </div>
    </div>`;

  async function showColor(res) {
    if (!res?.ok || res.cancelled) { setStatus(res?.error || "Annulé"); return; }
    const hex = res.hex || "";
    const rgb = res.rgb || res.rgb_str || "";
    const hsl = res.hsl || res.hsl_str || "";
    body.querySelector("#cpSwatch").style.background = hex || "#888";
    body.querySelector("#cpValues").innerHTML = [
      hex && `<div class="toolbar-row"><code style="font-family:var(--mono,monospace);font-size:0.9rem;flex:1;">${esc(hex)}</code><button class="action-btn" data-copy="${esc(hex)}">📋</button></div>`,
      rgb && `<div class="toolbar-row"><code style="font-family:var(--mono,monospace);font-size:0.84rem;flex:1;">${esc(rgb)}</code><button class="action-btn" data-copy="${esc(rgb)}">📋</button></div>`,
      hsl && `<div class="toolbar-row"><code style="font-family:var(--mono,monospace);font-size:0.84rem;flex:1;">${esc(hsl)}</code><button class="action-btn" data-copy="${esc(hsl)}">📋</button></div>`,
    ].filter(Boolean).join("");
    body.querySelectorAll("[data-copy]").forEach(btn => {
      btn.addEventListener("click", () => {
        navigator.clipboard?.writeText(btn.getAttribute("data-copy")).catch(() => {});
        setStatus("Copié !", "ok"); setTimeout(() => setStatus(""), 1500);
      });
    });
    setStatus("");
  }

  body.querySelector("#cpPick").addEventListener("click", async () => {
    const api = apiNs("mediakit.colorpicker");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("Cliquez sur la couleur souhaitée…");
    try { await showColor(await api.start_screen_pick()); } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#cpRefresh").addEventListener("click", async () => {
    const api = apiNs("mediakit.colorpicker");
    if (!api) return;
    try { await showColor(await api.get_last_color()); } catch (_) {}
  });

  const api = apiNs("mediakit.colorpicker");
  if (api) { try { const last = await api.get_last_color(); if (last?.ok) showColor(last); } catch (_) {} }

  window.__onScreenColor = (payload) => { if (payload?.ok) showColor(payload); };
  window.__onScreenColorCancel = () => setStatus("Annulé");
}

async function renderFontManager(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <input id="fmSearch" type="search" placeholder="Filtrer polices…" style="flex:1;max-width:260px;"/>
        <button class="btn ghost" id="fmRefresh" style="margin-left:auto;">🔄</button>
        <button class="btn" id="fmOpenFolder">📁 Dossier Fonts</button>
      </div>
      <div class="meta" id="fmCount" style="padding:4px 14px;"></div>
      <div class="table-wrap" id="fmTable"></div>
    </div>`;

  let allFonts = [];

  async function load() {
    const api = apiNs("mediakit.fontmanager");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("Chargement des polices…");
    try {
      const res = await api.list_fonts(400);
      allFonts = res?.fonts || [];
      body.querySelector("#fmCount").textContent = `${allFonts.length} police(s) détectée(s)`;
      render(body.querySelector("#fmSearch").value);
      setStatus("");
    } catch (e) { setStatus(String(e), "error"); }
  }

  function render(filter) {
    const q = (filter||"").toLowerCase();
    const rows = q ? allFonts.filter(f => (f.name||f.family||f).toLowerCase().includes(q)) : allFonts;
    const tableEl = body.querySelector("#fmTable");
    if (!rows.length) { tableEl.innerHTML = '<p class="empty-state">Aucune police</p>'; return; }
    tableEl.innerHTML = `<table class="data"><thead><tr><th>Nom</th><th>Fichier</th><th>Taille</th></tr></thead><tbody>
      ${rows.slice(0, 200).map(f => {
        const name = f.name || f.family || (typeof f === "string" ? f : "?");
        const file = f.file || f.filename || "";
        const size = f.size ? (Math.round(f.size/1024) + "KB") : "";
        return `<tr>
          <td style="font-family:${esc(name)},var(--font,sans-serif);font-size:0.9rem;">${esc(name)}</td>
          <td class="meta">${esc(file.split(/[/\\]/).pop())}</td>
          <td class="meta">${esc(size)}</td>
        </tr>`;
      }).join("")}
    </tbody></table>`;
  }

  body.querySelector("#fmSearch").addEventListener("input", (e) => render(e.target.value));
  body.querySelector("#fmRefresh").addEventListener("click", load);
  body.querySelector("#fmOpenFolder").addEventListener("click", async () => {
    const api = apiNs("mediakit.fontmanager");
    if (!api) return;
    const res = await api.open_folder("").catch(() => ({ ok: false }));
    setStatus(res?.ok ? "Dossier ouvert" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    setTimeout(() => setStatus(""), 2000);
  });

  await load();
}

async function renderMonitorInfo(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <span style="font-size:0.88rem;font-weight:600;">Écrans détectés</span>
        <button class="btn ghost" id="monRefresh" style="margin-left:auto;">🔄 Actualiser</button>
      </div>
      <div class="table-wrap" id="monTable"></div>
    </div>`;

  async function load() {
    const api = apiNs("mediakit.monitorinfo");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("…");
    try {
      const res = await api.list_monitors();
      const monitors = res?.monitors || [];
      const tableEl = body.querySelector("#monTable");
      if (!monitors.length) { tableEl.innerHTML = '<p class="empty-state">Aucun écran détecté</p>'; setStatus(""); return; }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>#</th><th>Résolution</th><th>DPI / Scale</th><th>Principal</th><th>Périphérique</th></tr></thead><tbody>
        ${monitors.map(m => `<tr>
          <td>${esc(String(m.index||"?"))}</td>
          <td><code style="font-family:var(--mono,monospace);">${esc(m.width||"?")}×${esc(m.height||"?")}</code></td>
          <td class="meta">${m.dpiX ? `${esc(String(m.dpiX))} DPI` : "—"} ${m.scalePercent ? `(${esc(String(m.scalePercent))}%)` : ""}</td>
          <td>${m.primary ? "✓" : ""}</td>
          <td class="meta">${esc(m.deviceName||"")}</td>
        </tr>`).join("")}
      </tbody></table>`;
      setStatus("");
    } catch (e) { setStatus(String(e), "error"); }
  }

  body.querySelector("#monRefresh").addEventListener("click", load);
  await load();
}

async function renderAudioDevice(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <span style="font-size:0.88rem;font-weight:600;">Périphériques audio</span>
        <button class="btn ghost" id="audRefresh" style="margin-left:auto;">🔄 Actualiser</button>
        <button class="btn" id="audMmsys">🔊 Paramètres audio</button>
      </div>
      <div class="table-wrap" id="audTable"></div>
    </div>`;

  async function load() {
    const api = apiNs("mediakit.audiodevice");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("…");
    try {
      const res = await api.list_devices();
      const devices = res?.devices || [];
      const tableEl = body.querySelector("#audTable");
      if (!devices.length) { tableEl.innerHTML = '<p class="empty-state">Aucun périphérique audio</p>'; setStatus(""); return; }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>Nom</th><th>Fabricant</th><th>Statut</th></tr></thead><tbody>
        ${devices.map(d => `<tr>
          <td>${esc(d.Name||d.name||"?")}</td>
          <td class="meta">${esc(d.Manufacturer||d.manufacturer||"—")}</td>
          <td class="meta" style="color:${(d.Status||d.status||"").toLowerCase().includes("ok") ? "var(--ok,#3dd68c)" : "var(--muted)"};">${esc(d.Status||d.status||"—")}</td>
        </tr>`).join("")}
      </tbody></table>`;
      setStatus("");
    } catch (e) { setStatus(String(e), "error"); }
  }

  body.querySelector("#audRefresh").addEventListener("click", load);
  body.querySelector("#audMmsys").addEventListener("click", async () => {
    const api = apiNs("mediakit.audiodevice");
    if (!api) return;
    const res = await api.open_mmsys().catch(() => ({ ok: false }));
    setStatus(res?.ok ? "Panneau audio ouvert" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    setTimeout(() => setStatus(""), 2000);
  });

  await load();
}

async function renderWallpaperPick(body, setStatus) {
  body.innerHTML = `
    <div class="card-grid" style="margin-bottom:10px;" id="wpCards">
      <div class="card hub-skel" style="height:72px;"></div>
      <div class="card hub-skel" style="height:72px;"></div>
    </div>
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="wpPickFile">🖼 Choisir une image</button>
        <span id="wpFileName" class="meta">—</span>
        <button class="btn accent" id="wpSet" disabled>✓ Définir comme fond</button>
      </div>
    </div>
    <div class="panel flex-fill">
      <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">Historique</div>
      <div class="table-wrap" id="wpHistory"></div>
    </div>`;

  let selectedPath = "";

  async function loadStatus() {
    const api = apiNs("mediakit.wallpaperpick");
    if (!api) return;
    try {
      const st = await api.status();
      const hist = await api.get_history();
      body.querySelector("#wpCards").innerHTML = `
        <div class="card"><span class="label">Fonds d'écran enregistrés</span><span class="value">${esc(String(st?.historyCount ?? "—"))}</span></div>
        <div class="card"><span class="label">Module</span><span class="value">In-Hub</span></div>`;
      const items = hist?.history || [];
      const histEl = body.querySelector("#wpHistory");
      if (!items.length) { histEl.innerHTML = '<p class="empty-state">Aucun historique</p>'; return; }
      histEl.innerHTML = `<table class="data"><thead><tr><th>Image</th><th>Date</th><th></th></tr></thead><tbody>
        ${items.slice(0,20).map(it => `<tr>
          <td class="meta">${esc((it.path||"").split(/[/\\]/).pop())}</td>
          <td class="meta">${esc((it.date||it.ts||"").slice(0,19))}</td>
          <td><button class="action-btn" data-path="${esc(it.path||"")}">Appliquer</button></td>
        </tr>`).join("")}
      </tbody></table>`;
      histEl.querySelectorAll("[data-path]").forEach(btn => {
        btn.addEventListener("click", () => {
          selectedPath = btn.getAttribute("data-path");
          body.querySelector("#wpFileName").textContent = selectedPath.split(/[/\\]/).pop();
          body.querySelector("#wpSet").disabled = false;
        });
      });
    } catch (_) {}
  }

  body.querySelector("#wpPickFile").addEventListener("click", async () => {
    const api = apiNs("mediakit.wallpaperpick");
    if (!api?.pick_file) {
      if (window.pywebview?.api) {
        try {
          const r = await window.pywebview.api.pick_image_file?.();
          if (r?.ok && r.path) { selectedPath = r.path; body.querySelector("#wpFileName").textContent = r.path.split(/[/\\]/).pop(); body.querySelector("#wpSet").disabled = false; }
        } catch (_) {}
      }
      return;
    }
    try {
      const r = await api.pick_file();
      if (r?.ok && r.path) { selectedPath = r.path; body.querySelector("#wpFileName").textContent = r.path.split(/[/\\]/).pop(); body.querySelector("#wpSet").disabled = false; }
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#wpSet").addEventListener("click", async () => {
    const api = apiNs("mediakit.wallpaperpick");
    if (!api || !selectedPath) return;
    const prep = await api.prepare_action("set_wallpaper", { path: selectedPath }).catch(() => null);
    if (!prep?.ok || !prep.token) { setStatus("Confirmation refusée", "error"); return; }
    setStatus("Application du fond d'écran…");
    try {
      const res = await api.set_wallpaper(selectedPath, prep.token);
      setStatus(res?.ok ? "Fond d'écran appliqué ✓" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
      if (res?.ok) await loadStatus();
    } catch (e) { setStatus(String(e), "error"); }
  });

  await loadStatus();
}

// ─── main mount ──────────────────────────────────────────────────────────────

export async function mount(root) {
  const { body, setStatus, setSegment } = mountModuleShell(root, {
    title: "MediaKit",
    subtitle: "Capture · ImgBatch · ColorPicker · FontManager · MonitorInfo · AudioDevice · WallpaperPick",
    segments: SEGMENTS,
    fill: false,
    onSegment: async (id, b) => {
      b.innerHTML = "";
      setStatus("");
      if (id === "capture")       await renderCapture(b, setStatus);
      else if (id === "imgbatch")      await renderImgBatch(b, setStatus);
      else if (id === "colorpicker")   await renderColorPicker(b, setStatus);
      else if (id === "fontmanager")   await renderFontManager(b, setStatus);
      else if (id === "monitorinfo")   await renderMonitorInfo(b, setStatus);
      else if (id === "audiodevice")   await renderAudioDevice(b, setStatus);
      else if (id === "wallpaperpick") await renderWallpaperPick(b, setStatus);
    },
  });

  await waitNs("mediakit.capture", null, 8000);
  await setSegment("capture", { silent: false });
}
