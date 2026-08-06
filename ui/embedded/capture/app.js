(function () {
  "use strict";

  const SUITE_I18N = {
    fr: {
      tagline: "Capture · annotation",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "Capture",
      subtitle: "Annoter et pipette — local",
      tabAnnotate: "Annoter",
      tabColor: "Couleur",
      meta: "Capturez une zone ou l’écran, annotez, copiez ou enregistrez.",
      btnRegion: "Zone",
      btnFull: "Écran entier",
      toolRect: "Rectangle",
      toolPen: "Trait libre",
      toolArrow: "Flèche",
      toolBlur: "Masque privacy",
      stroke: "Épaisseur",
      btnUndo: "Annuler",
      btnClear: "Effacer",
      btnCopy: "Copier",
      btnSave: "Enregistrer",
      empty: "Aucune capture — choisissez Zone ou Écran entier.",
      featuresTitle: "Fonctions",
      features: "Capture annotée et pipette couleur.",
      privacy:
        "Mr-Aurevo-X ne collecte aucune donnée. Capture et annotations restent sur cet ordinateur.",
      colorTitle: "Pipette couleur",
      colorDesc: "Ouvre ColorPicker (compagnon L'Atelier) pour prélever une couleur à l’écran.",
      btnOpenColor: "Ouvrir ColorPicker",
      colorMissing: "ColorPicker introuvable dans L'Atelier",
      colorReady: "ColorPicker disponible",
      launched: "ColorPicker lancé",
      ready: "Prêt",
      capturing: "Capture…",
      selectRegion: "Sélectionnez une zone à l’écran…",
      captureReady: "Capture prête — annotez puis copiez / enregistrez",
      cancelled: "Capture annulée",
      hostMissing: "Host indisponible",
      noImage: "Aucune image",
      copied: "Image copiée dans le presse-papiers",
      saved: "Enregistré : ",
      saveCancelled: "Enregistrement annulé",
      undone: "Dernière annotation annulée",
      nothingUndo: "Rien à annuler",
      cleared: "Annotations effacées",
      confirmClear: "Effacer toutes les annotations ?",
      fail: "Échec",
    },
    en: {
      tagline: "Capture · annotate",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "Capture",
      subtitle: "Annotate and color picker — local",
      tabAnnotate: "Annotate",
      tabColor: "Color",
      meta: "Capture a region or the full screen, annotate, then copy or save.",
      btnRegion: "Region",
      btnFull: "Full screen",
      toolRect: "Rectangle",
      toolPen: "Freehand",
      toolArrow: "Arrow",
      toolBlur: "Privacy mask",
      stroke: "Thickness",
      btnUndo: "Undo",
      btnClear: "Clear",
      btnCopy: "Copy",
      btnSave: "Save",
      empty: "No capture yet — choose Region or Full screen.",
      featuresTitle: "Features",
      features: "Annotated capture and color picker.",
      privacy:
        "Mr-Aurevo-X does not collect your data. Captures and annotations stay on this PC.",
      colorTitle: "Color picker",
      colorDesc: "Opens ColorPicker (L'Atelier companion) to sample a screen color.",
      btnOpenColor: "Open ColorPicker",
      colorMissing: "ColorPicker not found in L'Atelier",
      colorReady: "ColorPicker available",
      launched: "ColorPicker launched",
      ready: "Ready",
      capturing: "Capturing…",
      selectRegion: "Select a region on screen…",
      captureReady: "Capture ready — annotate, then copy or save",
      cancelled: "Capture cancelled",
      hostMissing: "Host unavailable",
      noImage: "No image",
      copied: "Image copied to clipboard",
      saved: "Saved: ",
      saveCancelled: "Save cancelled",
      undone: "Last annotation undone",
      nothingUndo: "Nothing to undo",
      cleared: "Annotations cleared",
      confirmClear: "Clear all annotations?",
      fail: "Failed",
    },
  };

  const state = { booted: false, lang: "fr", wired: false };
  const t = (k) => (SUITE_I18N[state.lang] && SUITE_I18N[state.lang][k]) || SUITE_I18N.fr[k] || k;

  const el = {
    meta: document.getElementById("meta"),
    status: document.getElementById("status"),
    stage: document.getElementById("stage"),
    canvas: document.getElementById("canvas"),
    btnCapture: document.getElementById("btnCapture"),
    btnCaptureRegion: document.getElementById("btnCaptureRegion"),
    btnUndo: document.getElementById("btnUndo"),
    btnClear: document.getElementById("btnClear"),
    btnCopy: document.getElementById("btnCopy"),
    btnSave: document.getElementById("btnSave"),
    strokeWidth: document.getElementById("strokeWidth"),
    strokeVal: document.getElementById("strokeVal"),
    tools: Array.from(document.querySelectorAll("[data-tool]")),
    btnOpenColor: document.getElementById("btnOpenColor"),
    colorPath: document.getElementById("colorPath"),
  };

  const ctx = el.canvas.getContext("2d");
  const RED = "#e03545";
  const BLUR = "#000000";

  let tool = "rect";
  let baseImage = null;
  let shapes = [];
  let draft = null;
  let drawing = false;
  let lineWidth = 4;
  let api = null;

  function currentWidth() {
    return Math.max(1, Math.min(48, Number(el.strokeWidth.value) || lineWidth));
  }

  function apiReady(timeoutMs) {
    const ms = typeof timeoutMs === "number" ? timeoutMs : 12000;
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      const done = () => resolve(window.pywebview && window.pywebview.api);
      window.addEventListener("pywebviewready", done, { once: true });
      setTimeout(done, ms);
    });
  }

  function setStatus(text, isError) {
    el.status.textContent = text || "";
    el.status.classList.toggle("error", !!isError);
    el.status.classList.toggle("ok", !isError && !!text);
    if (window.SuiteProgress && /^(prêt|ready)$/i.test(String(text || ""))) window.SuiteProgress.forceClear();
  }

  async function setStatusBusy(text) {
    setStatus(text);
    if (window.SuiteProgress) window.SuiteProgress.setBusy(text || "…");
    await new Promise((r) => setTimeout(r, 40));
  }

  function switchTab(name) {
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      const on = btn.getAttribute("data-tab") === name;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".hub-panel").forEach((panel) => {
      const on = panel.getAttribute("data-panel") === name;
      panel.classList.toggle("active", on);
      panel.hidden = !on;
    });
  }

  function setTool(name) {
    tool = name;
    el.tools.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tool === name);
    });
  }

  function canvasPoint(ev) {
    const rect = el.canvas.getBoundingClientRect();
    const scaleX = el.canvas.width / rect.width;
    const scaleY = el.canvas.height / rect.height;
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
      ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
      return;
    }
    ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
    ctx.drawImage(baseImage, 0, 0);
    shapes.forEach((s) => drawShape(ctx, s));
    if (draft) drawShape(ctx, draft);
  }

  function loadImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(t("noImage")));
      img.src = dataUrl;
    });
  }

  async function applyCapture(res) {
    if (!res || !res.ok) {
      if (res && res.cancelled) {
        setStatus(t("cancelled"));
        return;
      }
      setStatus((res && res.error) || t("capturing"), true);
      return;
    }
    const src = res.data_url || res.url;
    if (!src) {
      setStatus((res && res.error) || t("noImage"), true);
      return;
    }
    const img = await loadImage(src);
    baseImage = img;
    el.canvas.width = img.naturalWidth || img.width;
    el.canvas.height = img.naturalHeight || img.height;
    shapes = [];
    draft = null;
    el.stage.classList.add("has-image");
    redraw();
    el.meta.textContent = `${el.canvas.width} × ${el.canvas.height} px`;
    setStatus(t("captureReady"));
  }

  async function onCaptureFull() {
    if (!api || !api.capture_screen) {
      setStatus(t("hostMissing"), true);
      return;
    }
    await setStatusBusy(t("capturing"));
    try {
      await applyCapture(await api.capture_screen());
    } catch (e) {
      setStatus(String(e.message || e), true);
    }
  }

  async function onCaptureRegion() {
    if (!api || !api.capture_region) {
      setStatus(t("hostMissing"), true);
      return;
    }
    setStatus(t("selectRegion"));
    try {
      await applyCapture(await api.capture_region());
    } catch (e) {
      setStatus(String(e.message || e), true);
    }
  }

  function exportDataUrl() {
    if (!baseImage) return null;
    redraw();
    return el.canvas.toDataURL("image/png");
  }

  async function onCopy() {
    const dataUrl = exportDataUrl();
    if (!dataUrl) {
      setStatus(t("noImage"), true);
      return;
    }
    if (!api) {
      setStatus(t("hostMissing"), true);
      return;
    }
    try {
      let res;
      if (api.copy_image) {
        res = await api.copy_image(dataUrl);
      } else {
        const saved = await api.save_png(dataUrl);
        if (!saved || !saved.ok) {
          setStatus((saved && saved.error) || t("noImage"), true);
          return;
        }
        res = await api.copy_to_clipboard(saved.path);
      }
      if (res && res.ok) setStatus(t("copied"));
      else setStatus((res && res.error) || t("noImage"), true);
    } catch (e) {
      setStatus(String(e.message || e), true);
    }
  }

  async function onSave() {
    const dataUrl = exportDataUrl();
    if (!dataUrl) {
      setStatus(t("noImage"), true);
      return;
    }
    if (!api || !api.save_annotated) {
      setStatus(t("hostMissing"), true);
      return;
    }
    try {
      const res = await api.save_annotated(dataUrl);
      if (res && res.cancelled) {
        setStatus(t("saveCancelled"));
        return;
      }
      if (res && res.ok) setStatus(t("saved") + res.path);
      else setStatus((res && res.error) || t("noImage"), true);
    } catch (e) {
      setStatus(String(e.message || e), true);
    }
  }

  function onPointerDown(ev) {
    if (!baseImage) return;
    drawing = true;
    const p = canvasPoint(ev);
    const lw = currentWidth();
    lineWidth = lw;
    if (tool === "pen") {
      draft = { type: "pen", points: [p], lineWidth: lw };
    } else if (tool === "arrow") {
      draft = { type: "arrow", x1: p.x, y1: p.y, x2: p.x, y2: p.y, lineWidth: lw };
    } else {
      draft = {
        type: tool === "blur" ? "blur" : "rect",
        x: p.x,
        y: p.y,
        w: 0,
        h: 0,
        ox: p.x,
        oy: p.y,
        lineWidth: lw,
      };
    }
    el.canvas.setPointerCapture(ev.pointerId);
    redraw();
  }

  function onPointerMove(ev) {
    if (!drawing || !draft) return;
    const p = canvasPoint(ev);
    if (draft.type === "pen") {
      draft.points.push(p);
    } else if (draft.type === "arrow") {
      draft.x2 = p.x;
      draft.y2 = p.y;
    } else {
      draft.x = Math.min(draft.ox, p.x);
      draft.y = Math.min(draft.oy, p.y);
      draft.w = Math.abs(p.x - draft.ox);
      draft.h = Math.abs(p.y - draft.oy);
    }
    redraw();
  }

  function onPointerUp(ev) {
    if (!drawing) return;
    drawing = false;
    try {
      el.canvas.releasePointerCapture(ev.pointerId);
    } catch (_) {}
    if (draft) {
      if (draft.type === "pen" && (draft.points || []).length < 2) {
        draft = null;
      } else if (
        (draft.type === "rect" || draft.type === "blur") &&
        Math.abs(draft.w) < 2 &&
        Math.abs(draft.h) < 2
      ) {
        draft = null;
      } else if (
        draft.type === "arrow" &&
        Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < 4
      ) {
        draft = null;
      } else {
        shapes.push(draft);
        draft = null;
      }
    }
    redraw();
  }

  async function refreshColorTab() {
    if (!api) return;
    let available = false;
    let path = null;
    try {
      if (api.colorpicker_available) {
        const res = await api.colorpicker_available();
        available = !!(res && res.available);
        path = res && res.path;
      }
    } catch (_) {}
    el.colorPath.textContent = available ? (path || t("colorReady")) : t("colorMissing");
    el.btnOpenColor.disabled = !available;
  }

  async function bootSuite(a) {
    const suite = window.MrAurevoXSuite;
    if (suite) {
      const settings = await suite.loadSuiteSettings(a);
      state.lang = settings.language === "en" ? "en" : "fr";
      suite.applyAccent(settings.accent);
      if (suite.applyTheme) suite.applyTheme(settings.theme);
      suite.applyI18n(state.lang, SUITE_I18N);
    } else if (a && a.get_suite_settings) {
      try {
        const s = await a.get_suite_settings();
        if (s && s.language === "en") state.lang = "en";
      } catch (_) {}
    }
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const k = node.getAttribute("data-i18n");
      if (SUITE_I18N.fr[k]) node.textContent = t(k);
    });
    document.querySelectorAll("[data-i18n-title]").forEach((node) => {
      const k = node.getAttribute("data-i18n-title");
      if (SUITE_I18N.fr[k]) node.setAttribute("title", t(k));
    });
  }

  function wire() {
    if (state.wired) return;
    state.wired = true;
    document.getElementById("hubTabs").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-tab]");
      if (btn) switchTab(btn.getAttribute("data-tab"));
    });

    el.tools.forEach((btn) => {
      btn.addEventListener("click", () => setTool(btn.dataset.tool));
    });
    el.btnCapture.addEventListener("click", onCaptureFull);
    el.btnCaptureRegion.addEventListener("click", onCaptureRegion);
    el.btnCopy.addEventListener("click", onCopy);
    el.btnSave.addEventListener("click", onSave);
    el.btnUndo.addEventListener("click", () => {
      shapes.pop();
      redraw();
      setStatus(shapes.length ? t("undone") : t("nothingUndo"));
    });
    el.btnClear.addEventListener("click", () => {
      if (shapes.length && !confirm(t("confirmClear"))) return;
      shapes = [];
      draft = null;
      redraw();
      setStatus(t("cleared"));
    });
    el.strokeWidth.addEventListener("input", () => {
      lineWidth = currentWidth();
      el.strokeVal.textContent = String(lineWidth);
    });

    el.canvas.addEventListener("pointerdown", onPointerDown);
    el.canvas.addEventListener("pointermove", onPointerMove);
    el.canvas.addEventListener("pointerup", onPointerUp);
    el.canvas.addEventListener("pointercancel", onPointerUp);

    el.btnOpenColor.addEventListener("click", async () => {
      if (!api) return setStatus(t("hostMissing"), true);
      const fn = api.open_colorpicker || api.open_suite_app;
      const res = await fn.call(api, "ColorPicker");
      setStatus(res && res.ok ? t("launched") : (res && res.error) || t("fail"), !(res && res.ok));
    });
  }

  async function boot() {
    try {
      const next = await apiReady(12000);
      if (next) api = next;
      if (state.booted && api) {
        await refreshColorTab();
        setStatus(t("ready"));
        return;
      }
      if (state.booted) return;
      state.booted = true;
      await bootSuite(api);
      wire();
      el.strokeVal.textContent = String(currentWidth());
      await refreshColorTab();
      setStatus(api ? t("ready") : t("hostMissing"), !api);
    } catch (e) {
      setStatus(String(e.message || e), true);
    }
  }

  window.addEventListener("pywebviewready", () => {
    if (window.pywebview && window.pywebview.api) {
      api = window.pywebview.api;
      boot();
    }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
