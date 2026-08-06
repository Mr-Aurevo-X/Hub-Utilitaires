(() => {
  "use strict";

  const SUITE_I18N = {
    fr: {
      tagline: "Outils PDF · pypdf",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "PDF",
      featuresTitle: "Fonctions",
      features: "Fusionner, diviser, compresser et faire pivoter des PDF localement.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Traitement local uniquement.",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      loading: "Chargement…",
      filesTitle: "Fichiers PDF",
      btnPickFiles: "Choisir des PDF…",
      btnClear: "Effacer la liste",
      noFiles: "Aucun fichier sélectionné.",
      outputTitle: "Sortie",
      outPathLabel: "Chemin de sortie",
      btnPickOut: "Parcourir…",
      actionsTitle: "Actions",
      btnMerge: "Fusionner",
      btnSplit: "Diviser par page",
      btnCompress: "Compresser",
      btnRotate: "Pivoter 90°",
      btnOpenFolder: "Ouvrir le dossier",
      errNoFiles: "Veuillez sélectionner au moins un fichier PDF.",
      errOneFile: "Sélectionnez un seul fichier PDF pour cette action.",
      errNoOut: "Veuillez spécifier un chemin de sortie.",
      mergeOk: "Fusion réussie → {out} ({pages} pages)",
      splitOk: "{count} page(s) extraite(s) dans {dir}",
      compressOk: "Compressé → {out} ({saved} Ko économisés)",
      rotateOk: "Pivoté → {out} ({pages} pages)",
      processing: "Traitement en cours…",
    },
    en: {
      tagline: "PDF tools · pypdf",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "PDF",
      featuresTitle: "Features",
      features: "Merge, split, compress and rotate PDFs locally.",
      privacy: "Mr-Aurevo-X does not collect your data. Local processing only.",
      hostMissing: "Host unavailable",
      ready: "Ready",
      loading: "Loading…",
      filesTitle: "PDF Files",
      btnPickFiles: "Choose PDFs…",
      btnClear: "Clear list",
      noFiles: "No file selected.",
      outputTitle: "Output",
      outPathLabel: "Output path",
      btnPickOut: "Browse…",
      actionsTitle: "Actions",
      btnMerge: "Merge",
      btnSplit: "Split by page",
      btnCompress: "Compress",
      btnRotate: "Rotate 90°",
      btnOpenFolder: "Open folder",
      errNoFiles: "Please select at least one PDF file.",
      errOneFile: "Select a single PDF file for this action.",
      errNoOut: "Please specify an output path.",
      mergeOk: "Merged → {out} ({pages} pages)",
      splitOk: "{count} page(s) extracted into {dir}",
      compressOk: "Compressed → {out} ({saved} KB saved)",
      rotateOk: "Rotated → {out} ({pages} pages)",
      processing: "Processing…",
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
    if (el) el.textContent = text || "?";
  }

  function setResult(text) {
    const el = document.getElementById("resultBox");
    if (el) el.textContent = text || "";
  }

  // ---- file list state ----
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
      rm.textContent = "×";
      rm.title = "Retirer";
      rm.addEventListener("click", () => {
        selectedFiles.splice(i, 1);
        renderFileList();
        setMeta(`${selectedFiles.length} fichier(s)`);
      });
      li.appendChild(rm);
      ul.appendChild(li);
    });
  }

  function bytesToKb(n) {
    return (n / 1024).toFixed(1);
  }

  // ---- init ----
  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    applyI18n();
    setStatus(t("ready"));
    setMeta(t("ready"));

    document.getElementById("btnPickFiles").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      setStatus(t("loading"));
      const res = await api.pick_files();
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); return; }
      if (res.paths && res.paths.length > 0) {
        res.paths.forEach((p) => { if (!selectedFiles.includes(p)) selectedFiles.push(p); });
        renderFileList();
        setMeta(`${selectedFiles.length} fichier(s)`);
      }
      setStatus(t("ready"));
    });

    document.getElementById("btnClear").addEventListener("click", () => {
      selectedFiles = [];
      renderFileList();
      setMeta(t("ready"));
      setResult("");
      setStatus(t("ready"));
    });

    document.getElementById("btnPickOut").addEventListener("click", async () => {
      if (!api) return;
      const res = await api.pick_output_file("output.pdf");
      if (res && res.ok && res.path) {
        document.getElementById("outPath").value = res.path;
      }
    });

    document.getElementById("btnMerge").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      if (selectedFiles.length === 0) { setStatus(t("errNoFiles"), "error"); return; }
      const outPath = document.getElementById("outPath").value.trim();
      if (!outPath) { setStatus(t("errNoOut"), "error"); return; }
      setStatus(t("processing"));
      const res = await api.merge_pdfs(selectedFiles, outPath);
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); setResult(""); return; }
      setResult(t("mergeOk", { out: res.out, pages: res.pages }));
      setStatus(t("ready"), "ok");
    });

    document.getElementById("btnSplit").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      if (selectedFiles.length === 0) { setStatus(t("errNoFiles"), "error"); return; }
      if (selectedFiles.length > 1) { setStatus(t("errOneFile"), "error"); return; }
      const outDir = document.getElementById("outPath").value.trim();
      if (!outDir) { setStatus(t("errNoOut"), "error"); return; }
      setStatus(t("processing"));
      const res = await api.split_pdf(selectedFiles[0], outDir);
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); setResult(""); return; }
      setResult(t("splitOk", { count: res.count, dir: outDir }) + "\n\n" + (res.files || []).join("\n"));
      setStatus(t("ready"), "ok");
    });

    document.getElementById("btnCompress").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      if (selectedFiles.length === 0) { setStatus(t("errNoFiles"), "error"); return; }
      if (selectedFiles.length > 1) { setStatus(t("errOneFile"), "error"); return; }
      const outPath = document.getElementById("outPath").value.trim();
      if (!outPath) { setStatus(t("errNoOut"), "error"); return; }
      setStatus(t("processing"));
      const res = await api.compress_pdf(selectedFiles[0], outPath);
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); setResult(""); return; }
      setResult(t("compressOk", { out: res.out, saved: bytesToKb(res.saved_bytes) }));
      setStatus(t("ready"), "ok");
    });

    document.getElementById("btnRotate").addEventListener("click", async () => {
      if (!api) { setStatus(t("hostMissing"), "error"); return; }
      if (selectedFiles.length === 0) { setStatus(t("errNoFiles"), "error"); return; }
      if (selectedFiles.length > 1) { setStatus(t("errOneFile"), "error"); return; }
      const outPath = document.getElementById("outPath").value.trim();
      if (!outPath) { setStatus(t("errNoOut"), "error"); return; }
      setStatus(t("processing"));
      const res = await api.rotate_pdf(selectedFiles[0], 90, outPath);
      if (!res || !res.ok) { setStatus(res && res.error || "Error", "error"); setResult(""); return; }
      setResult(t("rotateOk", { out: res.out, pages: res.pages }));
      setStatus(t("ready"), "ok");
    });

    document.getElementById("btnOpen").addEventListener("click", async () => {
      if (!api) return;
      const outPath = document.getElementById("outPath").value.trim();
      if (outPath) {
        await api.open_folder(outPath);
      }
    });

    renderFileList();
  })();
})();
