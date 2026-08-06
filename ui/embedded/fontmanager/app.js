(() => {
  "use strict";
  const SUITE_I18N = {
  "fr": {
    "tagline": "Polices · dossiers Fonts",
    "copyright": "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
    "title": "Polices",
    "featuresTitle": "Fonctions",
    "features": "Liste les polices des dossiers système et utilisateur.",
    "privacy": "Mr-Aurevo-X ne collecte aucune donnée. Lecture locale des polices uniquement.",
    "hostMissing": "Host indisponible",
    "ready": "Prêt",
    "fail": "Échec",
    "loading": "Chargement…",
    "btnRefresh": "Rafraîchir",
    "filterPh": "Filtrer…",
    "btnOpen": "Dossier",
    "thName": "Nom",
    "thExt": "Ext",
    "thSize": "Ko",
    "metaCount": "{n} polices",
    "empty": "Aucune police",
    "needSelect": "Sélectionnez une police"
  },
  "en": {
    "tagline": "Fonts · Fonts folders",
    "copyright": "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
    "title": "Fonts",
    "featuresTitle": "Features",
    "features": "List fonts from system and user folders.",
    "privacy": "Mr-Aurevo-X does not collect your data. Local fonts view only.",
    "hostMissing": "Host unavailable",
    "ready": "Ready",
    "fail": "Failed",
    "loading": "Loading…",
    "btnRefresh": "Refresh",
    "filterPh": "Filter…",
    "btnOpen": "Folder",
    "thName": "Name",
    "thExt": "Ext",
    "thSize": "KB",
    "metaCount": "{n} fonts",
    "empty": "No fonts",
    "needSelect": "Select a font"
  }
};

  let suiteLang = "fr";
  const t = (key) => (SUITE_I18N[suiteLang] && SUITE_I18N[suiteLang][key]) || SUITE_I18N.fr[key] || key;

  async function bootSuite(api) {
    const suite = window.MrAurevoXSuite;
    if (!suite) {
      if (api && api.get_suite_settings) {
        try {
          const s = await api.get_suite_settings();
          if (s && s.accent) applyAccent(s.accent);
          if (s && s.language === "en") suiteLang = "en";
        } catch (_) {}
      } else if (api && api.get_suite_accent) {
        try {
          const a = await api.get_suite_accent();
          if (a && a.accent) applyAccent(a.accent);
        } catch (_) {}
      }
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

  async function apiReady() {
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      window.addEventListener("pywebviewready", () => resolve(window.pywebview.api), { once: true });
      setTimeout(() => resolve(window.pywebview && window.pywebview.api), 2500);
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setStatus(text, isError) {
    if (!el.status) return;
    el.status.textContent = text || "";
    el.status.classList.toggle("error", !!isError);
    const s = String(text || "").trim();
    if (/^(prêt|ready|échec|failed|ok)$/i.test(s) || s === "") {
      if (window.SuiteProgress) window.SuiteProgress.forceClear();
    }
  }

  async function setStatusBusy(text, isError) {
    setStatus(text, isError);
    if (window.SuiteProgress) window.SuiteProgress.setBusy(text || "…");
    await new Promise((r) => setTimeout(r, 40));
  }

  function clearProgress() {
    if (window.SuiteProgress) window.SuiteProgress.forceClear();
  }

  const el = { filter: document.getElementById("filter"), tbody: document.getElementById("tbody"),
    meta: document.getElementById("meta"), status: document.getElementById("status"),
    btnRefresh: document.getElementById("btnRefresh"), btnOpen: document.getElementById("btnOpen") };
  let rows = [], selected = null;

  function render() {
    const q = (el.filter.value || "").toLowerCase();
    const shown = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q));
    if (!shown.length) {
      el.tbody.innerHTML = `<tr><td colspan="3">${escapeHtml(t("empty"))}</td></tr>`;
    } else {
      el.tbody.innerHTML = shown.map((r) => `<tr data-path="${escapeHtml(r.path||"")}" class="${selected===r.path?"selected":""}">
        <td>${escapeHtml(r.name||"")}</td><td>${escapeHtml(r.ext||"")}</td><td>${escapeHtml(r.sizeKb)}</td></tr>`).join("");
    }
    el.meta.textContent = t("metaCount").replace("{n}", String(shown.length));
    el.tbody.querySelectorAll("tr[data-path]").forEach((tr) => tr.addEventListener("click", () => {
      selected = tr.getAttribute("data-path"); render();
    }));
  }

  async function refresh() {
    const api = await apiReady();
    if (!api) { setStatus(t("hostMissing"), true); return; }
    await setStatusBusy(t("loading"));
    const res = await api.list_fonts();
    if (!res || !res.ok) { setStatus((res && res.error) || t("fail"), true); return; }
    rows = res.fonts || []; render(); setStatus(t("ready"));
  }

  el.btnRefresh.addEventListener("click", refresh);
  el.filter.addEventListener("input", render);
  el.btnOpen.addEventListener("click", async () => {
    if (!selected) { setStatus(t("needSelect"), true); return; }
    const api = await apiReady();
    await api.open_folder(selected);
  });
  (async () => { const api = await apiReady(); await bootSuite(api); await refresh(); })();

})();
