(() => {
  "use strict";
  const SUITE_I18N = {
  "fr": {
    "tagline": "Périphériques audio · mmsys",
    "copyright": "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
    "title": "Audio",
    "featuresTitle": "Fonctions",
    "features": "Liste les périphériques son et ouvre mmsys.cpl.",
    "privacy": "Mr-Aurevo-X ne collecte aucune donnée. Lecture locale audio uniquement.",
    "hostMissing": "Host indisponible",
    "ready": "Prêt",
    "fail": "Échec",
    "loading": "Chargement…",
    "btnRefresh": "Rafraîchir",
    "filterPh": "Filtrer…",
    "btnMmsys": "Ouvrir mmsys.cpl",
    "thName": "Nom",
    "thStatus": "État",
    "thMfr": "Fabricant",
    "emptyState": "Aucun périphérique",
    "metaCount": "{n} périphérique(s)",


  },
  "en": {
    "tagline": "Audio devices · mmsys",
    "copyright": "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
    "title": "Audio",
    "featuresTitle": "Features",
    "features": "List sound devices and open mmsys.cpl.",
    "privacy": "Mr-Aurevo-X does not collect your data. Local audio view only.",
    "hostMissing": "Host unavailable",
    "ready": "Ready",
    "fail": "Failed",
    "loading": "Loading…",
    "btnRefresh": "Refresh",
    "filterPh": "Filter…",
    "btnMmsys": "Open mmsys.cpl",
    "thName": "Name",
    "thStatus": "Status",
    "thMfr": "Manufacturer",
    "emptyState": "No devices",
    "metaCount": "{n} device(s)",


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

  const el = { filter: document.getElementById("filter"), tbody: document.getElementById("tbody"), meta: document.getElementById("meta"),
    status: document.getElementById("status"), btnRefresh: document.getElementById("btnRefresh"),
    btnMmsys: document.getElementById("btnMmsys") };
  let rows = [];

  function render() {
    const q = ((el.filter && el.filter.value) || "").toLowerCase();
    const shown = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q));
    if (!shown.length) {
      el.tbody.innerHTML = `<tr class="empty"><td colspan="3">${escapeHtml(t("emptyState"))}</td></tr>`;
    } else {
      el.tbody.innerHTML = shown.map((d) => `<tr>
      <td class="wrap">${escapeHtml(d.Name||"")}</td><td>${escapeHtml(d.Status||"")}</td>
      <td>${escapeHtml(d.Manufacturer||"")}</td></tr>`).join("");
    }
    el.meta.textContent = t("metaCount").replace("{n}", String(shown.length));
  }

  async function refresh() {
    const api = await apiReady();
    if (!api) { setStatus(t("hostMissing"), true); return; }
    await setStatusBusy(t("loading"));
    const res = await api.list_devices();
    if (!res || !res.ok) { setStatus((res && res.error) || t("fail"), true); return; }
    rows = res.devices || [];
    render();
    setStatus(t("ready"));
  }

  el.btnRefresh.addEventListener("click", refresh);
  if (el.filter) el.filter.addEventListener("input", render);
  el.btnMmsys.addEventListener("click", async () => {
    const api = await apiReady();
    const res = await api.open_mmsys();
    setStatus(res && res.ok ? t("ready") : ((res && res.error) || t("fail")), !(res && res.ok));
  });
  (async () => { const api = await apiReady(); await bootSuite(api); await refresh(); })();

})();
