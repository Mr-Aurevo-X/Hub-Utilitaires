/**
 * Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 * Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X
 */
/**
 * MediaKit — native DOM in-hub module (H7, no iframe).
 * Segments: Capture · ImgBatch · ColorPicker · FontManager · MonitorInfo · AudioDevice · WallpaperPick
 */
import { mountModuleShell, waitNs, esc, apiNs } from "./_in_hub.js";
import { t } from "../i18n.js";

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

async function renderCapture(body, setStatus, askConfirm) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <p class="meta" style="margin-bottom:8px;">${esc(t("mkCapBlurb"))}</p>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px;">
        <button class="btn accent" id="capRegion">✂ ${esc(t("mkCapRegion"))}</button>
        <button class="btn" id="capFull">📷 ${esc(t("mkCapFull"))}</button>
        <span style="width:1px;height:22px;background:var(--border);margin:0 2px;"></span>
        <button type="button" class="btn tool is-active" data-tool="rect" title="${esc(t("mkCapToolRectTitle"))}">${esc(t("mkCapToolRect"))}</button>
        <button type="button" class="btn tool" data-tool="pen" title="${esc(t("mkCapToolPenTitle"))}">${esc(t("mkCapToolPen"))}</button>
        <button type="button" class="btn tool" data-tool="arrow" title="${esc(t("mkCapToolArrowTitle"))}">${esc(t("mkCapToolArrow"))}</button>
        <button type="button" class="btn tool" data-tool="blur" title="${esc(t("mkCapToolBlurTitle"))}">${esc(t("mkCapToolBlur"))}</button>
        <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;margin-left:4px;">
          ${esc(t("mkCapStroke"))}
          <input type="range" id="capStroke" min="1" max="24" value="4" style="width:90px;"/>
          <span id="capStrokeVal" class="meta">4</span>
        </label>
        <button class="btn ghost" id="capUndo">↩ ${esc(t("mkCapUndo"))}</button>
        <button class="btn ghost" id="capClearAnn">${esc(t("mkCapClearAnn"))}</button>
        <button class="btn" id="capCopy" style="margin-left:auto;">📋 ${esc(t("mkCapCopy"))}</button>
        <button class="btn accent" id="capSave">💾 ${esc(t("mkCapSave"))}</button>
      </div>
      <div id="capStage" style="position:relative;min-height:160px;display:flex;align-items:center;justify-content:center;background:var(--bg0);border-radius:12px;border:1px solid var(--border);overflow:auto;">
        <canvas id="capCanvas" width="1" height="1" style="display:none;max-width:100%;cursor:crosshair;touch-action:none;"></canvas>
        <span id="capEmpty" style="color:var(--muted);font-size:0.84rem;">${esc(t("mkCapEmpty"))}</span>
      </div>
      <div id="capMeta" class="meta" style="margin-top:6px;"></div>
    </div>
    <div class="panel">
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;align-items:center;">
        <span style="font-size:0.88rem;font-weight:600;">${esc(t("mkCapColorPicker"))}</span>
        <span id="capColorPath" class="meta" style="flex:1;"></span>
        <button class="btn" id="capOpenColor">🎯 ${esc(t("mkCapOpenColorPicker"))}</button>
      </div>
    </div>`;

  const canvas = body.querySelector("#capCanvas");
  const ctx = canvas.getContext("2d");
  const emptyEl = body.querySelector("#capEmpty");
  const metaEl = body.querySelector("#capMeta");
  const strokeEl = body.querySelector("#capStroke");
  const strokeVal = body.querySelector("#capStrokeVal");
  const toolBtns = Array.from(body.querySelectorAll("[data-tool]"));
  const RED = "#e03545";
  const BLUR = "#000000";

  let tool = "rect";
  let baseImage = null;
  let shapes = [];
  let draft = null;
  let drawing = false;
  let lineWidth = 4;

  function currentWidth() {
    return Math.max(1, Math.min(48, Number(strokeEl.value) || lineWidth));
  }

  function setTool(name) {
    tool = name;
    toolBtns.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.tool === name));
  }

  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY,
    };
  }

  function drawShape(c, s) {
    if (!s) return;
    const lw = Math.max(1, Number(s.lineWidth) || lineWidth);
    c.save();
    if (s.type === "rect") {
      c.strokeStyle = RED;
      c.lineWidth = lw;
      c.strokeRect(s.x, s.y, s.w, s.h);
    } else if (s.type === "blur") {
      c.fillStyle = BLUR;
      c.fillRect(s.x, s.y, s.w, s.h);
    } else if (s.type === "pen") {
      c.strokeStyle = RED;
      c.lineWidth = lw;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      (s.points || []).forEach((p, i) => {
        if (i === 0) c.moveTo(p.x, p.y);
        else c.lineTo(p.x, p.y);
      });
      c.stroke();
    } else if (s.type === "arrow") {
      c.strokeStyle = RED;
      c.fillStyle = RED;
      c.lineWidth = lw;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(s.x1, s.y1);
      c.lineTo(s.x2, s.y2);
      c.stroke();
      const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      const head = Math.max(10, lw * 4.5);
      c.beginPath();
      c.moveTo(s.x2, s.y2);
      c.lineTo(s.x2 - head * Math.cos(angle - 0.4), s.y2 - head * Math.sin(angle - 0.4));
      c.lineTo(s.x2 - head * Math.cos(angle + 0.4), s.y2 - head * Math.sin(angle + 0.4));
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function redraw() {
    if (!baseImage) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baseImage, 0, 0);
    shapes.forEach((s) => drawShape(ctx, s));
    if (draft) drawShape(ctx, draft);
  }

  function loadImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(t("mkCapNoImage")));
      img.src = dataUrl;
    });
  }

  async function applyCapture(res) {
    if (!res?.ok) {
      if (res?.cancelled) { setStatus(t("mkCapCancelled")); return; }
      setStatus(t("commonError", { err: res?.error || "?" }), "error");
      return;
    }
    const src = res.data_url || res.url;
    if (!src) { setStatus(t("mkCapNoImage"), "error"); return; }
    const img = await loadImage(src);
    baseImage = img;
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    shapes = [];
    draft = null;
    canvas.style.display = "block";
    emptyEl.style.display = "none";
    redraw();
    metaEl.textContent = `${canvas.width} × ${canvas.height} px` +
      (res.path ? ` · ${String(res.path).split(/[/\\]/).pop()}` : "");
    setStatus(t("mkCapReady"), "ok");
  }

  function exportDataUrl() {
    if (!baseImage) return null;
    redraw();
    return canvas.toDataURL("image/png");
  }

  toolBtns.forEach((btn) => btn.addEventListener("click", () => setTool(btn.dataset.tool)));
  strokeEl.addEventListener("input", () => {
    lineWidth = currentWidth();
    strokeVal.textContent = String(lineWidth);
  });

  body.querySelector("#capFull").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("mkCapCapturing"));
    try { await applyCapture(await api.capture_screen()); }
    catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#capRegion").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("mkCapSelectRegion"));
    try { await applyCapture(await api.capture_region()); }
    catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#capUndo").addEventListener("click", () => {
    shapes.pop();
    redraw();
    setStatus(shapes.length ? t("mkCapUndoDone") : t("mkCapNothingUndo"), "ok");
  });

  body.querySelector("#capClearAnn").addEventListener("click", async () => {
    if (shapes.length) {
      const ok = askConfirm
        ? await askConfirm(t("mkCapConfirmClearAnn"), t("confirmTitle"))
        : window.confirm(t("mkCapConfirmClearAnn"));
      if (!ok) return;
    }
    shapes = [];
    draft = null;
    redraw();
    setStatus(t("mkCapAnnCleared"), "ok");
  });

  body.querySelector("#capCopy").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    const dataUrl = exportDataUrl();
    if (!api || !dataUrl) { setStatus(t("mkCapNoImage"), "error"); return; }
    setStatus(t("mkCapCopying"));
    try {
      let res;
      if (api.copy_image) res = await api.copy_image(dataUrl);
      else {
        const saved = await api.save_png(dataUrl);
        if (!saved?.ok) { setStatus(saved?.error || t("commonFail"), "error"); return; }
        res = await api.copy_to_clipboard(saved.path);
      }
      setStatus(res?.ok ? t("mkCapCopiedClipboard") : (res?.error || t("commonFail")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#capSave").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    const dataUrl = exportDataUrl();
    if (!api?.save_annotated || !dataUrl) { setStatus(t("mkCapNoImage"), "error"); return; }
    setStatus(t("mkCapSaving"));
    try {
      const res = await api.save_annotated(dataUrl);
      if (res?.cancelled) { setStatus(t("mkCapSaveCancelled")); return; }
      setStatus(res?.ok ? t("mkCapSaved", { path: res.path }) : (res?.error || t("commonFail")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  canvas.addEventListener("pointerdown", (ev) => {
    if (!baseImage) return;
    drawing = true;
    const p = canvasPoint(ev);
    const lw = currentWidth();
    lineWidth = lw;
    if (tool === "pen") draft = { type: "pen", points: [p], lineWidth: lw };
    else if (tool === "arrow") draft = { type: "arrow", x1: p.x, y1: p.y, x2: p.x, y2: p.y, lineWidth: lw };
    else {
      draft = {
        type: tool === "blur" ? "blur" : "rect",
        x: p.x, y: p.y, w: 0, h: 0, ox: p.x, oy: p.y, lineWidth: lw,
      };
    }
    try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
    redraw();
  });

  canvas.addEventListener("pointermove", (ev) => {
    if (!drawing || !draft) return;
    const p = canvasPoint(ev);
    if (draft.type === "pen") draft.points.push(p);
    else if (draft.type === "arrow") { draft.x2 = p.x; draft.y2 = p.y; }
    else {
      draft.x = Math.min(draft.ox, p.x);
      draft.y = Math.min(draft.oy, p.y);
      draft.w = Math.abs(p.x - draft.ox);
      draft.h = Math.abs(p.y - draft.oy);
    }
    redraw();
  });

  function onPointerUp(ev) {
    if (!drawing) return;
    drawing = false;
    try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
    if (draft) {
      if (draft.type === "pen" && (draft.points || []).length < 2) draft = null;
      else if ((draft.type === "rect" || draft.type === "blur") && Math.abs(draft.w) < 2 && Math.abs(draft.h) < 2) draft = null;
      else if (draft.type === "arrow" && Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < 4) draft = null;
      else { shapes.push(draft); draft = null; }
    }
    redraw();
  }
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  async function refreshColorTab() {
    const api = apiNs("mediakit.capture");
    const pathEl = body.querySelector("#capColorPath");
    const btn = body.querySelector("#capOpenColor");
    if (!api?.colorpicker_available) {
      pathEl.textContent = t("mkCapColorUnavailable");
      btn.disabled = true;
      return;
    }
    try {
      const res = await api.colorpicker_available();
      const available = !!(res && res.available);
      pathEl.textContent = available ? (res.path || t("mkCapColorAvailable")) : t("mkCapColorNotInAtelier");
      btn.disabled = !available;
    } catch (_) {
      pathEl.textContent = t("mkCapColorUnavailable");
      btn.disabled = true;
    }
  }

  body.querySelector("#capOpenColor").addEventListener("click", async () => {
    const api = apiNs("mediakit.capture");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const fn = api.open_colorpicker || api.open_suite_app;
    if (!fn) return;
    const res = await fn.call(api, "ColorPicker");
    setStatus(res?.ok ? t("mkCapColorPickerLaunched") : (res?.error || t("commonFail")), res?.ok ? "ok" : "error");
  });

  strokeVal.textContent = String(currentWidth());
  await refreshColorTab();
}

async function renderImgBatch(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px;">
        <button class="btn" id="ibPickFiles">🖼 ${esc(t("mkIbPickImages"))}</button>
        <span id="ibFileCount" class="meta">${esc(t("mkIbFileCount", { n: 0 }))}</span>
        <button class="btn" id="ibPickDest" style="margin-left:auto;">📁 ${esc(t("mkIbPickDest"))}</button>
        <span id="ibDestName" class="meta">—</span>
      </div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("mkIbFormat"))}
          <select id="ibFormat">
            <option value="">${esc(t("mkIbFormatKeep"))}</option>
            <option value="png">PNG</option>
            <option value="jpg">JPEG</option>
            <option value="webp">WebP</option>
          </select>
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("mkIbQuality"))}
          <input id="ibQuality" type="number" min="10" max="100" value="85" style="width:62px;"/>
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("mkIbMaxPx"))}
          <input id="ibMaxPx" type="number" min="0" max="8000" value="0" placeholder="${esc(t("mkIbMaxPxPh"))}" style="width:80px;"/>
        </label>
        <button class="btn accent" id="ibProcess">⚡ ${esc(t("mkIbProcess"))}</button>
      </div>
      <div id="ibProgress" class="meta"></div>
    </div>`;

  let selectedPaths = [];
  let destPath = "";

  body.querySelector("#ibPickFiles").addEventListener("click", async () => {
    const api = apiNs("mediakit.imgbatch");
    if (!api?.pick_files) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const r = await api.pick_files();
    if (r?.ok && r.paths?.length) {
      selectedPaths = r.paths;
      body.querySelector("#ibFileCount").textContent = t("mkIbFileCount", { n: selectedPaths.length });
    }
  });

  body.querySelector("#ibPickDest").addEventListener("click", async () => {
    const api = apiNs("mediakit.imgbatch");
    if (!api?.pick_dest_folder) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const r = await api.pick_dest_folder();
    if (r?.ok && r.path) { destPath = r.path; body.querySelector("#ibDestName").textContent = destPath.split(/[/\\]/).pop(); }
  });

  body.querySelector("#ibProcess").addEventListener("click", async () => {
    const api = apiNs("mediakit.imgbatch");
    if (!api?.process_images) { setStatus(t("commonApiUnavailable"), "error"); return; }
    if (!selectedPaths.length || !destPath) { setStatus(t("mkIbSelectImagesDest"), "error"); return; }
    const fmt = body.querySelector("#ibFormat").value;
    const quality = parseInt(body.querySelector("#ibQuality").value) || 85;
    const maxPx = parseInt(body.querySelector("#ibMaxPx").value) || 0;
    setStatus(t("mkIbProcessing"));
    try {
      const res = await api.process_images(selectedPaths, destPath, { format: fmt || null, quality, maxPx: maxPx || null });
      setStatus(res?.ok ? t("mkIbProcessed", { n: res.processed || selectedPaths.length }) : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderColorPicker(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="margin-bottom:12px;">
        <button class="btn accent" id="cpPick">🎯 ${esc(t("mkCpPick"))}</button>
        <button class="btn ghost" id="cpRefresh">🔄 ${esc(t("mkCpRefresh"))}</button>
      </div>
      <div id="cpDisplay" style="display:flex;align-items:center;gap:16px;padding:12px;background:var(--bg0);border-radius:12px;border:1px solid var(--border);">
        <div id="cpSwatch" style="width:64px;height:64px;border-radius:12px;border:1px solid var(--border);flex-shrink:0;background:#888;"></div>
        <div id="cpValues" style="display:flex;flex-direction:column;gap:6px;flex:1;"></div>
      </div>
    </div>`;

  async function showColor(res) {
    if (!res?.ok || res.cancelled) { setStatus(res?.error || t("commonCancel")); return; }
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
        setStatus(t("commonCopiedBang"), "ok"); setTimeout(() => setStatus(""), 1500);
      });
    });
    setStatus("");
  }

  body.querySelector("#cpPick").addEventListener("click", async () => {
    const api = apiNs("mediakit.colorpicker");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("mkCpPickHint"));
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
  window.__onScreenColorCancel = () => setStatus(t("commonCancel"));
}

async function renderFontManager(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <input id="fmSearch" type="search" placeholder="${esc(t("mkFmFilterPh"))}" style="flex:1;max-width:260px;"/>
        <button class="btn ghost" id="fmRefresh" style="margin-left:auto;">🔄</button>
        <button class="btn" id="fmOpenFolder">📁 ${esc(t("mkFmOpenFolder"))}</button>
      </div>
      <div class="meta" id="fmCount" style="padding:4px 14px;"></div>
      <div class="table-wrap" id="fmTable"></div>
    </div>`;

  let allFonts = [];

  async function load() {
    const api = apiNs("mediakit.fontmanager");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("mkFmLoading"));
    try {
      const res = await api.list_fonts(400);
      allFonts = res?.fonts || [];
      body.querySelector("#fmCount").textContent = t("mkFmCount", { n: allFonts.length });
      render(body.querySelector("#fmSearch").value);
      setStatus("");
    } catch (e) { setStatus(String(e), "error"); }
  }

  function render(filter) {
    const q = (filter||"").toLowerCase();
    const rows = q ? allFonts.filter(f => (f.name||f.family||f).toLowerCase().includes(q)) : allFonts;
    const tableEl = body.querySelector("#fmTable");
    if (!rows.length) { tableEl.innerHTML = '<p class="empty-state">' + esc(t("mkFmEmpty")) + '</p>'; return; }
    tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("mkFmColName"))}</th><th>${esc(t("mkFmColFile"))}</th><th>${esc(t("mkFmColSize"))}</th></tr></thead><tbody>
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
    setStatus(res?.ok ? t("mkFmFolderOpened") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
    setTimeout(() => setStatus(""), 2000);
  });

  await load();
}

async function renderMonitorInfo(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <span style="font-size:0.88rem;font-weight:600;">${esc(t("mkMonTitle"))}</span>
        <button class="btn ghost" id="monRefresh" style="margin-left:auto;">🔄 ${esc(t("commonRefresh"))}</button>
      </div>
      <div class="table-wrap" id="monTable"></div>
    </div>`;

  async function load() {
    const api = apiNs("mediakit.monitorinfo");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("commonEllipsis"));
    try {
      const res = await api.list_monitors();
      const monitors = res?.monitors || [];
      const tableEl = body.querySelector("#monTable");
      if (!monitors.length) { tableEl.innerHTML = '<p class="empty-state">' + esc(t("mkMonEmpty")) + '</p>'; setStatus(""); return; }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("mkMonColIndex"))}</th><th>${esc(t("mkMonColResolution"))}</th><th>${esc(t("mkMonColDpi"))}</th><th>${esc(t("mkMonColPrimary"))}</th><th>${esc(t("mkMonColDevice"))}</th></tr></thead><tbody>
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
        <span style="font-size:0.88rem;font-weight:600;">${esc(t("mkAudTitle"))}</span>
        <button class="btn ghost" id="audRefresh" style="margin-left:auto;">🔄 ${esc(t("commonRefresh"))}</button>
        <button class="btn" id="audMmsys">🔊 ${esc(t("mkAudSettings"))}</button>
      </div>
      <div class="table-wrap" id="audTable"></div>
    </div>`;

  async function load() {
    const api = apiNs("mediakit.audiodevice");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("commonEllipsis"));
    try {
      const res = await api.list_devices();
      const devices = res?.devices || [];
      const tableEl = body.querySelector("#audTable");
      if (!devices.length) { tableEl.innerHTML = '<p class="empty-state">' + esc(t("mkAudEmpty")) + '</p>'; setStatus(""); return; }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("mkAudColName"))}</th><th>${esc(t("mkAudColManufacturer"))}</th><th>${esc(t("mkAudColStatus"))}</th></tr></thead><tbody>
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
    setStatus(res?.ok ? t("mkAudPanelOpened") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
        <button class="btn" id="wpPickFile">🖼 ${esc(t("mkWpPickFile"))}</button>
        <span id="wpFileName" class="meta">—</span>
        <button class="btn accent" id="wpSet" disabled>✓ ${esc(t("mkWpSet"))}</button>
      </div>
    </div>
    <div class="panel flex-fill">
      <div style="font-size:0.82rem;color:var(--muted);margin-bottom:6px;">${esc(t("mkWpHistory"))}</div>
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
        <div class="card"><span class="label">${esc(t("mkWpSavedCount"))}</span><span class="value">${esc(String(st?.historyCount ?? "—"))}</span></div>
        <div class="card"><span class="label">${esc(t("mkWpModule"))}</span><span class="value">${esc(t("mkWpInHub"))}</span></div>`;
      const items = hist?.history || [];
      const histEl = body.querySelector("#wpHistory");
      if (!items.length) { histEl.innerHTML = '<p class="empty-state">' + esc(t("mkWpEmptyHistory")) + '</p>'; return; }
      histEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("mkWpColImage"))}</th><th>${esc(t("mkWpColDate"))}</th><th></th></tr></thead><tbody>
        ${items.slice(0,20).map(it => `<tr>
          <td class="meta">${esc((it.path||"").split(/[/\\]/).pop())}</td>
          <td class="meta">${esc((it.date||it.ts||"").slice(0,19))}</td>
          <td><button class="action-btn" data-path="${esc(it.path||"")}">${esc(t("mkWpApply"))}</button></td>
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
    if (!prep?.ok || !prep.token) { setStatus(t("commonConfirmDenied"), "error"); return; }
    setStatus(t("mkWpApplying"));
    try {
      const res = await api.set_wallpaper(selectedPath, prep.token);
      setStatus(res?.ok ? t("mkWpApplied") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
      if (res?.ok) await loadStatus();
    } catch (e) { setStatus(String(e), "error"); }
  });

  await loadStatus();
}

// ─── main mount ──────────────────────────────────────────────────────────────

export async function mount(root) {
  const { body, setStatus, setSegment, askConfirm } = mountModuleShell(root, {
    title: t("mkTitle"),
    subtitle: t("modMediaKitDesc"),
    segments: SEGMENTS,
    fill: false,
    onSegment: async (id, b) => {
      b.innerHTML = "";
      setStatus("");
      if (id === "capture")       await renderCapture(b, setStatus, askConfirm);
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
