(() => {
  "use strict";
  const SUITE_I18N = {
    fr: {
      tagline: "Écrans et DPI",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "Moniteurs",
      featuresTitle: "Fonctions",
      features: "Liste les moniteurs (résolution, profondeur, zone de travail, DPI / échelle).",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Enumération locale des écrans.",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      fail: "Échec",
      loading: "Chargement…",
      btnRefresh: "Rafraîchir",
      thName: "Nom",
      thRes: "Résolution",
      thBits: "Bits",
      thScale: "Échelle",
      thPos: "Position",
      thPrimary: "Principal",
      yes: "Oui",
      no: "Non",
      metaCount: "{count} écran(s)",
      refreshing: "Actualisation…",
      scaleNA: "—",
    },
    en: {
      tagline: "Displays and DPI",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "Monitors",
      featuresTitle: "Features",
      features: "List monitors (resolution, bit depth, working area, DPI / scale).",
      privacy: "Mr-Aurevo-X does not collect your data. Local screen enumeration.",
      hostMissing: "Host unavailable",
      ready: "Ready",
      fail: "Failed",
      loading: "Loading…",
      btnRefresh: "Refresh",
      thName: "Name",
      thRes: "Resolution",
      thBits: "Bits",
      thScale: "Scale",
      thPos: "Position",
      thPrimary: "Primary",
      yes: "Yes",
      no: "No",
      metaCount: "{count} display(s)",
      refreshing: "Refreshing…",
      scaleNA: "—",
    },
  };

  let suiteLang = "fr";
  let rows = [];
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
    const accent = String(hex || "#10b981").trim();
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
    tbody: document.getElementById("tbody"),
    meta: document.getElementById("meta"),
    status: document.getElementById("status"),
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

  function render() {
    el.tbody.innerHTML = "";
    el.meta.textContent = fmt("metaCount", { count: rows.length });
    rows.forEach((m) => {
      const tr = document.createElement("tr");
      const name = m.friendlyName || m.deviceName || "—";
      const scale = m.scalePercent != null ? `${m.scalePercent}%` : t("scaleNA");
      tr.innerHTML = `<td>${escapeHtml(m.index)}</td>
        <td class="mono">${escapeHtml(name)}</td>
        <td>${escapeHtml(m.width)}×${escapeHtml(m.height)}</td>
        <td>${escapeHtml(m.bitsPerPixel)}</td>
        <td>${escapeHtml(scale)}</td>
        <td>${escapeHtml(m.boundsX)}, ${escapeHtml(m.boundsY)}</td>
        <td>${m.primary ? t("yes") : t("no")}</td>`;
      el.tbody.appendChild(tr);
    });
  }

  async function refresh() {
    const api = await apiReady();
    if (!api) { setStatus(t("hostMissing"), true); return; }
    await setStatusBusy(t("refreshing"));
    try {
      const res = await api.list_monitors();
      if (!res || !res.ok) { setStatus((res && res.error) || t("fail"), true); return; }
      rows = Array.isArray(res.monitors) ? res.monitors : [];
      render();
      setStatus(t("ready"));
    } catch (err) { setStatus(String(err.message || err), true); }
  }

  el.btnRefresh.addEventListener("click", refresh);

  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    await setStatusBusy(t("loading"));
    await refresh();
  })();
})();
