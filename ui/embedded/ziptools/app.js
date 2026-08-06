(() => {
  "use strict";
  const SUITE_I18N = {
    fr: {
      tagline: "Archives ZIP · 7z · RAR",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans L'Atelier PC Command",
      title: "Archives",
      subtitle: "Compresser et extraire",
      featuresTitle: "Fonctions",
      features: "Créer ZIP (ou 7z si 7-Zip installé). Extraire ZIP, RAR, 7z, TAR.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Opérations locales uniquement.",
      createTitle: "Créer une archive",
      extractTitle: "Extraire une archive",
      zipPath: "Fichier archive (.zip / .7z)",
      zipIn: "Archive (.zip / .rar / .7z / .tar)",
      folderPath: "Dossier source",
      destPath: "Destination",
      zipPh: "C:\\...\\archive.zip",
      extractPh: "C:\\...\\archive.zip",
      folderPh: "C:\\...\\dossier",
      destPh: "C:\\...\\extrait",
      createHint: "ZIP toujours. .7z si 7-Zip est disponible. Pas de création RAR.",
      sevenOk: "7-Zip détecté — RAR / 7z / TAR disponibles.",
      sevenMissing: "7-Zip introuvable — ZIP seul ; installez 7-Zip pour RAR / 7z / TAR.",
      browse: "Parcourir",
      btnCreate: "Créer",
      btnExtract: "Extraire",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      fail: "Échec",
      working: "Traitement…",
      created: "Archive créée : {path}",
      extracted: "Extraction terminée : {path}",
      confirmExtract: "Extraire l'archive vers cette destination ? Les fichiers existants peuvent être écrasés.",
    },
    en: {
      tagline: "ZIP · 7z · RAR archives",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "Archives",
      subtitle: "Compress and extract",
      featuresTitle: "Features",
      features: "Create ZIP (or 7z if 7-Zip is installed). Extract ZIP, RAR, 7z, TAR.",
      privacy: "Mr-Aurevo-X does not collect your data. Local operations only.",
      createTitle: "Create archive",
      extractTitle: "Extract archive",
      zipPath: "Archive file (.zip / .7z)",
      zipIn: "Archive (.zip / .rar / .7z / .tar)",
      folderPath: "Source folder",
      destPath: "Destination",
      zipPh: "C:\\...\\archive.zip",
      extractPh: "C:\\...\\archive.zip",
      folderPh: "C:\\...\\folder",
      destPh: "C:\\...\\extract",
      createHint: "ZIP always. .7z if 7-Zip is available. No RAR creation.",
      sevenOk: "7-Zip detected — RAR / 7z / TAR available.",
      sevenMissing: "7-Zip not found — ZIP only; install 7-Zip for RAR / 7z / TAR.",
      browse: "Browse",
      btnCreate: "Create",
      btnExtract: "Extract",
      hostMissing: "Host unavailable",
      ready: "Ready",
      fail: "Failed",
      working: "Working…",
      created: "Archive created: {path}",
      extracted: "Extraction done: {path}",
      confirmExtract: "Extract to this destination? Existing files may be overwritten.",
    },
  };

  let suiteLang = "fr";
  const t = (key) => (SUITE_I18N[suiteLang] && SUITE_I18N[suiteLang][key]) || SUITE_I18N.fr[key] || key;

  async function bootSuite(api) {
    const suite = window.MrAurevoXSuite;
    if (!suite) return suiteLang;
    const settings = await suite.loadSuiteSettings(api);
    suiteLang = settings.language === "en" ? "en" : "fr";
    suite.applyAccent(settings.accent);
    suite.applyI18n(suiteLang, SUITE_I18N);
    return suiteLang;
  }

  async function apiReady() {
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      window.addEventListener("pywebviewready", () => resolve(window.pywebview.api), { once: true });
      setTimeout(() => resolve(window.pywebview && window.pywebview.api), 2500);
    });
  }

  function fmt(key, vars) {
    let s = t(key);
    Object.entries(vars || {}).forEach(([k, v]) => {
      s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    });
    return s;
  }

  function setStatus(text, isError) {
    const el = document.getElementById("status");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("error", !!isError);
    if (window.SuiteProgress && /^(prêt|ready)$/i.test(String(text || ""))) window.SuiteProgress.forceClear();
  }

  async function setStatusBusy(text, isError) {
    setStatus(text, isError);
    if (window.SuiteProgress) window.SuiteProgress.setBusy(text || "…");
    await new Promise((r) => setTimeout(r, 40));
  }

  async function refreshSevenHint(api) {
    const hint = document.getElementById("sevenHint");
    if (!hint) return;
    if (!api || !api.seven_zip_available) {
      hint.textContent = t("sevenMissing");
      return;
    }
    try {
      const res = await api.seven_zip_available();
      hint.textContent = res && res.available ? t("sevenOk") : t("sevenMissing");
    } catch (_) {
      hint.textContent = t("sevenMissing");
    }
  }

  async function pick(api, mode, targetId) {
    let res;
    if (mode === "folder") {
      if (!api.pick_folder) return;
      res = await api.pick_folder();
    } else if (mode === "create") {
      if (api.pick_save_archive) {
        res = await api.pick_save_archive("archive.zip");
      } else if (api.pick_file) {
        res = await api.pick_file("create");
      } else return;
    } else if (mode === "extract") {
      if (!api.pick_file) return;
      res = await api.pick_file("extract");
    } else {
      if (!api.pick_file) return;
      res = await api.pick_file();
    }
    if (res && res.ok && res.path) document.getElementById(targetId).value = res.path;
  }

  document.getElementById("btnBrowseZip").addEventListener("click", async () => {
    const api = await apiReady();
    if (api) await pick(api, "create", "zipOut");
  });
  document.getElementById("btnBrowseFolder").addEventListener("click", async () => {
    const api = await apiReady();
    if (api) await pick(api, "folder", "folderIn");
  });
  document.getElementById("btnBrowseZipIn").addEventListener("click", async () => {
    const api = await apiReady();
    if (api) await pick(api, "extract", "zipIn");
  });
  document.getElementById("btnBrowseDest").addEventListener("click", async () => {
    const api = await apiReady();
    if (api) await pick(api, "folder", "destOut");
  });

  document.getElementById("btnCreate").addEventListener("click", async () => {
    const api = await apiReady();
    if (!api) return setStatus(t("hostMissing"), true);
    const zip = document.getElementById("zipOut").value.trim();
    const folder = document.getElementById("folderIn").value.trim();
    if (!zip || !folder) return setStatus(t("fail"), true);
    await setStatusBusy(t("working"));
    const fn = api.create_archive || api.create_zip;
    const res = await fn.call(api, zip, folder);
    if (!res || !res.ok) return setStatus((res && res.error) || t("fail"), true);
    setStatus(fmt("created", { path: res.archivePath || res.zipPath || zip }));
  });

  document.getElementById("btnExtract").addEventListener("click", async () => {
    if (!window.confirm(t("confirmExtract"))) return;
    const api = await apiReady();
    if (!api) return setStatus(t("hostMissing"), true);
    const zip = document.getElementById("zipIn").value.trim();
    const dest = document.getElementById("destOut").value.trim();
    if (!zip || !dest) return setStatus(t("fail"), true);
    await setStatusBusy(t("working"));
    const fn = api.extract_archive || api.extract_zip;
    const res = await fn.call(api, zip, dest);
    if (!res || !res.ok) return setStatus((res && res.error) || t("fail"), true);
    setStatus(fmt("extracted", { path: res.dest || dest }));
  });

  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    await refreshSevenHint(api);
    setStatus(t("ready"));
  })();
})();
