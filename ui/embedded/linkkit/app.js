(function () {
  "use strict";

  const SUITE_I18N = {
    fr: {
      tagline: "Raccourcis · local",
      featuresTitle: "Fonctions",
      features: "Réparer les .lnk cassés et créer raccourcis, junctions ou symlinks.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Outils locaux uniquement.",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "LinkKit",
      subtitle: "L'Atelier Windows — raccourcis et liens",
      tabFix: "Réparer",
      tabMake: "Créer",
      filterPh: "Filtrer…",
      btnScan: "Scanner",
      btnDelete: "Supprimer",
      thPath: "Raccourci",
      thTarget: "Cible",
      empty: "Aucun raccourci cassé",
      metaCount: "{shown} / {total} cassé(s)",
      confirmDel: "Supprimer ce raccourci ?",
      linkLabel: "Lien",
      targetLabel: "Cible",
      argsLabel: "Args (.lnk)",
      wdLabel: "Dossier (.lnk)",
      btnLnk: "Créer .lnk",
      btnJunc: "Junction",
      btnSym: "Symlink",
      dirLabel: "Dossier",
      needFields: "Lien et cible requis",
      confirmOverwrite: "« {path} » existe déjà. Écraser ?",
      hostMissing: "API indisponible — lancez via Atelier / Lancer.cmd",
      ready: "Prêt",
      fail: "Échec",
      loading: "Chargement…",
      alreadyAdmin: "Déjà en administrateur",
    },
    en: {
      tagline: "Shortcuts · local",
      featuresTitle: "Features",
      features: "Fix broken .lnk files and create shortcuts, junctions or symlinks.",
      privacy: "Mr-Aurevo-X does not collect your data. Local tools only.",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "LinkKit",
      subtitle: "L'Atelier Windows — shortcuts and links",
      tabFix: "Repair",
      tabMake: "Create",
      filterPh: "Filter…",
      btnScan: "Scan",
      btnDelete: "Delete",
      thPath: "Shortcut",
      thTarget: "Target",
      empty: "No broken shortcuts",
      metaCount: "{shown} / {total} broken",
      confirmDel: "Delete this shortcut?",
      linkLabel: "Link",
      targetLabel: "Target",
      argsLabel: "Args (.lnk)",
      wdLabel: "Workdir (.lnk)",
      btnLnk: "Create .lnk",
      btnJunc: "Junction",
      btnSym: "Symlink",
      dirLabel: "Directory",
      needFields: "Link and target required",
      confirmOverwrite: "\"{path}\" already exists. Overwrite?",
      hostMissing: "API unavailable — launch via Atelier / Lancer.cmd",
      ready: "Ready",
      fail: "Failed",
      loading: "Loading…",
      alreadyAdmin: "Already running as admin",
    },
  };

  let lang = "fr";
  let booted = false;
  let fixRows = [];
  let selected = null;

  const t = (k) => (SUITE_I18N[lang] && SUITE_I18N[lang][k]) || SUITE_I18N.fr[k] || k;

  function api() {
    return window.pywebview && window.pywebview.api;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setStatus(msg, ok) {
    const el = document.getElementById("status");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("ok", ok === true);
    el.classList.toggle("error", ok === false);
    if (window.SuiteProgress && (!msg || /^(prêt|ready|échec|failed|ok)$/i.test(String(msg).trim()))) {
      window.SuiteProgress.forceClear();
    }
  }

  async function setBusy(msg) {
    setStatus(msg);
    if (window.SuiteProgress) window.SuiteProgress.setBusy(msg || "…");
    await new Promise((r) => setTimeout(r, 40));
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (SUITE_I18N.fr[k]) el.textContent = t(k);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const k = el.getAttribute("data-i18n-placeholder");
      if (SUITE_I18N.fr[k]) el.setAttribute("placeholder", t(k));
    });
  }

  async function bootSuite() {
    const a = api();
    const suite = window.MrAurevoXSuite;
    if (suite) {
      const s = await suite.loadSuiteSettings(a);
      lang = s.language === "en" ? "en" : "fr";
      suite.applyAccent(s.accent);
      if (suite.applyTheme) suite.applyTheme(s.theme);
      suite.applyI18n(lang, SUITE_I18N);
    } else if (a && a.get_suite_settings) {
      try {
        const s = await a.get_suite_settings();
        if (s && s.language === "en") lang = "en";
      } catch (_) {}
    }
    applyI18n();
  }

  function switchTab(id) {
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      const on = btn.getAttribute("data-tab") === id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".hub-panel").forEach((panel) => {
      const on = panel.getAttribute("data-panel") === id;
      panel.classList.toggle("active", on);
      panel.hidden = !on;
    });
  }

  function filteredFix() {
    const q = (document.getElementById("fixFilter")?.value || "").trim().toLowerCase();
    if (!q) return fixRows.slice();
    return fixRows.filter((r) =>
      [r.Path, r.Target].some((v) => String(v || "").toLowerCase().includes(q))
    );
  }

  function renderFix() {
    const tbody = document.getElementById("fixTbody");
    const meta = document.getElementById("fixMeta");
    const list = filteredFix();
    if (!list.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="2">${escapeHtml(t("empty"))}</td></tr>`;
    } else {
      tbody.innerHTML = list
        .map(
          (r) => `<tr data-path="${escapeHtml(r.Path || "")}" class="${selected === r.Path ? "selected" : ""}">
        <td class="wrap">${escapeHtml(r.Path || "")}</td>
        <td class="wrap">${escapeHtml(r.Target || "")}</td></tr>`
        )
        .join("");
      tbody.querySelectorAll("tr[data-path]").forEach((tr) => {
        tr.addEventListener("click", () => {
          selected = tr.getAttribute("data-path");
          renderFix();
        });
      });
    }
    meta.textContent = t("metaCount")
      .replace("{shown}", String(list.length))
      .replace("{total}", String(fixRows.length));
  }


  async function runCreate(fn, kind) {
    const linkRaw = (document.getElementById("link").value || "").trim();
    const targetRaw = (document.getElementById("target").value || "").trim();
    if (!linkRaw || !targetRaw) {
      setStatus(t("needFields"), false);
      return;
    }
    const a = api();
    if (!a) {
      setStatus(t("hostMissing"), false);
      return;
    }
    let checkPath = linkRaw;
    if (kind === "lnk" && !/\.lnk$/i.test(checkPath)) checkPath += ".lnk";
    if (a.path_exists) {
      const ex = await a.path_exists(checkPath);
      if (ex && ex.exists && !confirm(t("confirmOverwrite").replace("{path}", checkPath))) return;
    }
    await setBusy(t("loading"));
    const res = await fn(a);
    document.getElementById("out").textContent = JSON.stringify(res, null, 2);
    if (res && !res.ok && /admin|privil|accès|access|denied|symlink/i.test(String(res.error || ""))) {
    }
    setStatus(res && res.ok ? t("ready") : (res && res.error) || t("fail"), !!(res && res.ok));
  }

  function wire() {
    document.getElementById("hubTabs")?.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-tab]");
      if (btn) switchTab(btn.getAttribute("data-tab"));
    });

    document.getElementById("fixFilter")?.addEventListener("input", renderFix);

    document.getElementById("btnScan")?.addEventListener("click", async () => {
      const a = api();
      if (!a || !a.scan_broken) {
        setStatus(t("hostMissing"), false);
        return;
      }
      await setBusy(t("loading"));
      const res = await a.scan_broken();
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("fail"), false);
        return;
      }
      fixRows = res.shortcuts || [];
      selected = null;
      renderFix();
      setStatus(t("ready"), true);
    });

    document.getElementById("btnDelete")?.addEventListener("click", async () => {
      if (!selected || !confirm(t("confirmDel"))) return;
      const a = api();
      if (!a) return;
      await setBusy(t("loading"));
      const res = await a.delete_shortcut(selected);
      setStatus(res && res.ok ? t("ready") : (res && res.error) || t("fail"), !!(res && res.ok));
      if (res && res.ok) {
        fixRows = fixRows.filter((r) => r.Path !== selected);
        selected = null;
        renderFix();
      }
    });

    document.getElementById("btnLnk")?.addEventListener("click", () =>
      runCreate(
        (a) =>
          a.create_lnk(
            document.getElementById("link").value,
            document.getElementById("target").value,
            document.getElementById("args").value,
            document.getElementById("workdir").value
          ),
        "lnk"
      )
    );
    document.getElementById("btnJunc")?.addEventListener("click", () =>
      runCreate(
        (a) => a.create_junction(document.getElementById("link").value, document.getElementById("target").value),
        "junc"
      )
    );
    document.getElementById("btnSym")?.addEventListener("click", () =>
      runCreate(
        (a) =>
          a.create_symlink(
            document.getElementById("link").value,
            document.getElementById("target").value,
            !!document.getElementById("isDir").checked
          ),
        "sym"
      )
    );
  }

  async function boot() {
    if (booted) return;
    booted = true;
    wire();
    await bootSuite();
    renderFix();
    setStatus(t("ready"), true);
  }

  if (window.pywebview) {
    window.addEventListener("pywebviewready", boot);
    setTimeout(boot, 80);
  } else {
    window.addEventListener("pywebviewready", boot);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})();
