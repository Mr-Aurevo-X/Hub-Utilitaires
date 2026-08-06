(() => {
  "use strict";
  const SUITE_I18N = {
    fr: {
      tagline: "Raccourcis globaux Windows",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "Raccourcis",
      featuresTitle: "Fonctions",
      features: "Table Win+ documentée + quelques clés registre détectables. Lecture seule.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Liste locale statique + registre.",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      fail: "Échec",
      loading: "Chargement…",
      btnRefresh: "Rafraîchir",
      filterLabel: "Filtrer",
      filterPh: "Filtrer combinaison / action…",
      thCombo: "Combinaison",
      thAction: "Action",
      thSource: "Source",
      sourceStatic: "documenté",
      sourceRegistry: "registre",
      metaCount: "{shown} / {total}",
      refreshing: "Actualisation…",
      limitDefault: "La plupart des raccourcis globaux ne sont pas exposés dans le registre Windows.",
    },
    en: {
      tagline: "Windows global hotkeys",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "Hotkeys",
      featuresTitle: "Features",
      features: "Documented Win+ table plus a few registry-detectable keys. Read-only.",
      privacy: "Mr-Aurevo-X does not collect your data. Local static list + registry.",
      hostMissing: "Host unavailable",
      ready: "Ready",
      fail: "Failed",
      loading: "Loading…",
      btnRefresh: "Refresh",
      filterLabel: "Filter",
      filterPh: "Filter combo / action…",
      thCombo: "Combo",
      thAction: "Action",
      thSource: "Source",
      sourceStatic: "documented",
      sourceRegistry: "registry",
      metaCount: "{shown} / {total}",
      refreshing: "Refreshing…",
      limitDefault: "Most global hotkeys are not exposed in the Windows registry.",
    },
  };

  let suiteLang = "fr";
  let rows = [];
  let limitation = "";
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
    const accent = String(hex || "#f59e0b").trim();
    if (!(accent.startsWith("#") && (accent.length === 4 || accent.length === 7))) return;
    let h = accent.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    document.documentElement.style.setProperty("--accent", accent);
    document.documentElement.style.setProperty("--accent-dim", `rgba(${r}, ${g}, ${b}, 0.2)`);
    document.documentElement.style.setProperty("--accent-glow", `rgba(${r}, ${g}, ${b}, 0.4)`);
  }

  async function apiReady() {
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      window.addEventListener("pywebviewready", () => resolve(window.pywebview.api), { once: true });
      setTimeout(() => resolve(window.pywebview && window.pywebview.api), 2500);
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fmt(key, vars) {
    let s = t(key);
    Object.entries(vars || {}).forEach(([k, v]) => { s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(v)); });
    return s;
  }

  const el = {
    btnRefresh: document.getElementById("btnRefresh"),
    filter: document.getElementById("filter"),
    tbody: document.getElementById("tbody"),
    meta: document.getElementById("meta"),
    status: document.getElementById("status"),
    limitNote: document.getElementById("limitNote"),
  };

  function setStatus(text, isError) {
    el.status.textContent = text || "";
    el.status.classList.toggle("error", !!isError);
    if (/^(prêt|ready|échec|failed|ok)$/i.test(String(text || "").trim()) || !text) {
      if (window.SuiteProgress) window.SuiteProgress.forceClear();
    }
  }

  async function setStatusBusy(text, isError) {
    setStatus(text, isError);
    if (window.SuiteProgress) window.SuiteProgress.setBusy(text || "…");
    await new Promise((r) => setTimeout(r, 40));
  }

  function actionFor(r) {
    return suiteLang === "en" ? (r.action || r.actionFr || "") : (r.actionFr || r.action || "");
  }

  function filtered() {
    const q = (el.filter.value || "").trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.combo, r.action, r.actionFr, r.value, r.source].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }

  function render() {
    const list = filtered();
    el.tbody.innerHTML = "";
    el.meta.textContent = fmt("metaCount", { shown: list.length, total: rows.length });
    el.limitNote.textContent = limitation || t("limitDefault");
    list.forEach((r) => {
      const tr = document.createElement("tr");
      const src = r.source === "registry" ? t("sourceRegistry") : t("sourceStatic");
      const action = actionFor(r) + (r.value ? ` (${r.value})` : "");
      tr.innerHTML = `<td class="mono">${escapeHtml(r.combo || "")}</td>
        <td>${escapeHtml(action)}</td>
        <td><span class="badge-src">${escapeHtml(src)}</span></td>`;
      el.tbody.appendChild(tr);
    });
  }

  async function refresh() {
    const api = await apiReady();
    if (!api) { setStatus(t("hostMissing"), true); return; }
    await setStatusBusy(t("refreshing"));
    try {
      const res = await api.list_hotkeys();
      if (!res || !res.ok) { setStatus((res && res.error) || t("fail"), true); return; }
      rows = Array.isArray(res.hotkeys) ? res.hotkeys : [];
      limitation = res.limitation || "";
      render();
      setStatus(t("ready"));
    } catch (err) { setStatus(String(err.message || err), true); }
  }

  el.btnRefresh.addEventListener("click", refresh);
  el.filter.addEventListener("input", render);

  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    await setStatusBusy(t("loading"));
    await refresh();
  })();
})();
