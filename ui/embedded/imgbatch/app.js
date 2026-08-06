(() => {
  "use strict";

  const SUITE_I18N = {
    fr: {
      tagline: "Traitement images · Pillow",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "Batch",
      featuresTitle: "Fonctions",
      features: "Convertir, redimensionner et optimiser des images en lot.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Traitement local uniquement.",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      loading: "Chargement…",
      filesTitle: "Images",
      btnPickFiles: "Choisir des images…",
      btnClear: "Effacer la liste",
      noFiles: "Aucune image sélectionnée.",
      outputTitle: "Dossier de sortie",
      outDirLabel: "Chemin du dossier",
      btnPickFolder: "Parcourir…",
      optionsTitle: "Options",
      formatLabel: "Format de sortie",
      optKeep: "Garder l'original",
      maxWidthLabel: "Largeur max (px, 0 = aucune)",
      qualityLabel: "Qualité (1–95)",
      stripExifLabel: "Supprimer les métadonnées EXIF",
      btnProcess: "Traiter le lot",
      btnOpenFolder: "Ouvrir le dossier",
      errNoFiles: "Veuillez sélectionner au moins une image.",
      errNoDir: "Veuillez spécifier un dossier de sortie.",
      processing: "Traitement en cours…",
      doneMsg: "{ok}/{total} image(s) traitée(s) avec succès.",
    },
    en: {
      tagline: "Image processing · Pillow",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "Batch",
      featuresTitle: "Features",
      features: "Convert, resize and optimize images in batch.",
      privacy: "Mr-Aurevo-X does not collect your data. Local processing only.",
      hostMissing: "Host unavailable",
      ready: "Ready",
      loading: "Loading…",
      filesTitle: "Images",
      btnPickFiles: "Choose images…",
      btnClear: "Clear list",
      noFiles: "No image selected.",
      outputTitle: "Output folder",
      outDirLabel: "Folder path",
      btnPickFolder: "Browse…",
      optionsTitle: "Options",
      formatLabel: "Output format",
      optKeep: "Keep original",
      maxWidthLabel: "Max width (px, 0 = none)",
      qualityLabel: "Quality (1–95)",
      stripExifLabel: "Strip EXIF metadata",
      btnProcess: "Process batch",
      btnOpenFolder: "Open folder",
      errNoFiles: "Please select at least one image.",
      errNoDir: "Please specify an output folder.",
      processing: "Processing…",
      doneMsg: "{ok}/{total} image(s) processed successfully.",
    },
  };

  let suiteLang = "fr";
  const t = (key, vars = {}) => {
    let s = (SUITE_I18N[suiteLang] && SUITE_I18N[suiteLang][key]) || SUITE_I18N.fr[key] || key;
    for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
    return s;
  };

  async function bootSuite(api) {
    const suite = window.MrAurevoXSuite;
    if (!suite) {
      if (api && api.get_suite_settings) {
        try {
          const s = await api.get_suite_settings();
          if (s && s.accent) applyAccent(s.accent);
          if (s && s.language === "en") suiteLang = "en";
        } catch (_) {}
      }
      applyI18n();
      return suiteLang;
    }
    const settings = await suite.loadSuiteSettings(api);
    suiteLang = settings.language === "en" ? "en" : "fr";
    suite.applyAccent(settings.accent);
    suite.applyI18n(suiteLang, SUITE_I18N);
    return suiteLang;
  }

  function applyAccent(hex) {
    const accent = String(hex || "#e03545").trim();
    if (!(accent.startsWith("#") && (accent.length === 4 || accent.length === 7))) return;
    let h = accent.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const root = document.documentElement;
    root.style.setProperty("--accent", accent);
    root.style.setProperty("--accent-dim", `rgba(${r}, ${g}, ${b}, 0.2)`);
    root.style.setProperty("--accent-glow", `rgba(${r}, ${g}, ${b}, 0.4)`);
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (val !== key) el.textContent = val;
    });
    document.querySelectorAll("[data-i18n-opt]").forEach((el) => {
      const key = el.getAttribute("data-i18n-opt");
      const val = t(key);
      if (val !== key) el.textContent = val;
    });
    const pn = document.getElementById("privacyNote");
    if (pn) {
      const attr = `data-privacy-${suiteLang}`;
      if (pn.hasAttribute(attr)) pn.textContent = pn.getAttribute(attr);
    }
  }

  async function apiReady() {
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      window.addEventListener("pywebviewready", () => resolve(window.pywebview.api), { once: true });
      setTimeout(() => resolve(window.pywebview && window.pywebview.api), 2500);
    });
  }

  function setStatus(text, kind = "") {
    const el = document.getElementById("status");
    if (!el) return;
    el.textContent = text || "";
    el.className = "status" + (kind ? " " + kind : "");
  }

  function setMeta(text) {
    const el = document.getElementById("meta");
    if (el) el.textContent = text || "—";
  }

  function clearLog() {
    const log = document.getElementById("resultLog");
    if (log) log.innerHTML = "";
  }

  function appendLog(entry) {
    const log = document.getElementById("resultLog");
    if (!log) return;
    const div = document.createElement("div");
    div.className = "log-entry " + (entry.ok ? "ok" : "err");
    if (entry.ok) {
      const srcName = String(entry.path || "").replace(/\\/g, "/").split("/").pop();
      const outName = String(entry.out || "").replace(/\\/g, "/").split("/").pop();
      div.innerHTML = `<span class="log-name">${escHtml(srcName)}</span><span class="log-arrow">→</span><span class="log-out">${escHtml(outName)}</span>`;
    } else {
      const srcName = String(entry.path || "").replace(/\\/g, "/").split("/").pop();
      div.innerHTML = `<span class="log-name">${escHtml(srcName)}</span><span class="log-arrow"> — </span><span>${escHtml(entry.error || "error")}</span>`;
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  let selectedFiles = [];

  function renderFileList() {
    const ul = document.getElementById("fileList");
    if (!ul) return;
    ul.innerHTML = "";
    if (selectedFiles.length === 0) {
      const li = document.createElement("li");
      li.className = "empty-hint";
      li.textContent = t("noFiles");
      ul.appendChild(li);
      return;
    }
    selectedFiles.forEach((p, i) => {
      const li = document.createElement("li");
      const name = p.replace(/\\/g, "/").split("/").pop();
      li.title = p;
      li.textContent = name;
      const rm = document.createElement("button");
      rm.className = "remove-btn";
      rm.textContent = "✕";
      rm.addEventListener("click", () => {
        selectedFiles.splice(i, 1);
        renderFileList();
        setMeta(`${selectedFiles.length} image(s)`);
      });
      li.appendChild(rm);
      ul.appendChild(li);
    });
  }

  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    applyI18n();
    setStatus(t("ready"));

    document.getElementById("btnPickFiles").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      setStatus(t("loading"));
      const res = await api.pick_files();
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); return; }
      if (res.paths && res.paths.length > 0) {
        res.paths.forEach((p) => { if (!selectedFiles.includes(p)) selectedFiles.push(p); });
        renderFileList();
        setMeta(`${selectedFiles.length} image(s)`);
      }
      setStatus(t("ready"));
    });

    document.getElementById("btnClear").addEventListener("click", () => {
      selectedFiles = [];
      renderFileList();
      setMeta("—");
      clearLog();
      setStatus(t("ready"));
    });

    document.getElementById("btnPickFolder").addEventListener("click", async () => {
      if (!api) return;
      const res = await api.pick_folder();
      if (res && res.ok && res.path) {
        document.getElementById("outDir").value = res.path;
      }
    });

    document.getElementById("btnProcess").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      if (selectedFiles.length === 0) { setStatus(t("errNoFiles"), "error"); return; }
      const outDir = document.getElementById("outDir").value.trim();
      if (!outDir) { setStatus(t("errNoDir"), "error"); return; }

      const opts = {
        format: document.getElementById("optFormat").value,
        max_width: parseInt(document.getElementById("optMaxWidth").value) || 0,
        quality: parseInt(document.getElementById("optQuality").value) || 85,
        strip_exif: document.getElementById("optStripExif").checked,
      };

      setStatus(t("processing"));
      clearLog();

      const res = await api.process_batch(selectedFiles, outDir, opts);
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); return; }

      (res.results || []).forEach(appendLog);
      setMeta(`${res.ok_count}/${res.total}`);
      setStatus(t("doneMsg", { ok: res.ok_count, total: res.total }), res.ok_count === res.total ? "ok" : "error");
    });

    document.getElementById("btnOpenFolder").addEventListener("click", async () => {
      if (!api) return;
      const outDir = document.getElementById("outDir").value.trim();
      if (outDir) await api.open_folder(outDir);
    });

    renderFileList();
  })();
})();
