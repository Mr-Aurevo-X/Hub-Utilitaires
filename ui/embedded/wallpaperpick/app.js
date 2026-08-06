(() => {
  "use strict";
  const SUITE_I18N = {
  "fr": {
    "tagline": "Fond d'écran · historique",
    "copyright": "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
    "title": "Wallpaper",
    "featuresTitle": "Fonctions",
    "features": "Définit le fond d'écran et garde un historique.",
    "privacy": "Mr-Aurevo-X ne collecte aucune donnée. Historique local uniquement.",
    "hostMissing": "Host indisponible",
    "ready": "Prêt",
    "fail": "Échec",
    "loading": "Chargement…",
    "btnRefresh": "Rafraîchir",
    "filterPh": "Filtrer…",
    "pathLabel": "Image",
    "btnSet": "Appliquer",
    "histTitle": "Historique",
    "thPath": "Chemin",
    "thAt": "Date",
    "metaCount": "{n} élément(s)",
    "empty": "Aucun historique",
    "needPath": "Chemin image requis",
    "confirmSet": "Appliquer ce fond d'écran ?"
  },
  "en": {
    "tagline": "Wallpaper · history",
    "copyright": "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
    "title": "Wallpaper",
    "featuresTitle": "Features",
    "features": "Set wallpaper and keep a local history.",
    "privacy": "Mr-Aurevo-X does not collect your data. Local history only.",
    "hostMissing": "Host unavailable",
    "ready": "Ready",
    "fail": "Failed",
    "loading": "Loading…",
    "btnRefresh": "Refresh",
    "filterPh": "Filter…",
    "pathLabel": "Image",
    "btnSet": "Apply",
    "histTitle": "History",
    "thPath": "Path",
    "thAt": "Date",
    "metaCount": "{n} item(s)",
    "empty": "No history",
    "needPath": "Image path required",
    "confirmSet": "Apply this wallpaper?"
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

  const el = { path: document.getElementById("path"), tbody: document.getElementById("tbody"),
    meta: document.getElementById("meta"), status: document.getElementById("status"),
    btnSet: document.getElementById("btnSet") };

  function renderHist(hist) {
    const list = hist || [];
    if (!list.length) {
      el.tbody.innerHTML = `<tr><td colspan="2">${escapeHtml(t("empty"))}</td></tr>`;
    } else {
      el.tbody.innerHTML = list.map((h) => `<tr data-path="${escapeHtml(h.path||"")}">
        <td class="wrap">${escapeHtml(h.path||"")}</td><td>${escapeHtml(h.at||"")}</td></tr>`).join("");
      el.tbody.querySelectorAll("tr[data-path]").forEach((tr) => tr.addEventListener("click", () => {
        el.path.value = tr.getAttribute("data-path") || "";
      }));
    }
    el.meta.textContent = t("metaCount").replace("{n}", String(list.length));
  }

  async function loadHist() {
    const api = await apiReady();
    if (!api) return;
    const res = await api.get_history();
    if (res && res.ok) renderHist(res.history || []);
  }

  el.btnSet.addEventListener("click", async () => {
    const api = await apiReady();
    if (!api) { setStatus(t("hostMissing"), true); return; }
    if (!(el.path.value || "").trim()) { setStatus(t("needPath"), true); return; }
    if (!confirm(t("confirmSet"))) return;
    let token = null;
    if (api.prepare_action) {
      const prep = await api.prepare_action("set_wallpaper", { path: String(el.path.value || "").trim() });
      if (!prep || !prep.ok || !prep.token) {
        setStatus((prep && prep.error) || t("fail"), true);
        return;
      }
      token = prep.token;
    }
    const res = await api.set_wallpaper(el.path.value, token);
    setStatus(res && res.ok ? t("ready") : ((res && res.error) || t("fail")), !(res && res.ok));
    if (res && res.ok) renderHist(res.history || []);
  });
  (async () => { const api = await apiReady(); await bootSuite(api); await loadHist(); setStatus(t("ready")); })();

})();
