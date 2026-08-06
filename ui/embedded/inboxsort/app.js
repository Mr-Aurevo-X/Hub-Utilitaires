(() => {
  "use strict";

  const SUITE_I18N = {
    fr: {
      featuresTitle: "Fonctions",
      features:
        "Range Downloads et dossiers surveillés selon des règles, avec aperçu et annulation.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Tri local uniquement.",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      tagline: "Règles · aperçu · annulation",
      title: "Organiser",
      subtitle:
        "Choisissez les sources, ajustez les règles, prévisualisez puis appliquez.",
      sourcesTitle: "Sources",
      rulesTitle: "Règles",
      previewTitle: "Aperçu",
      btnPreview: "Aperçu",
      btnApply: "Appliquer",
      btnUndo: "Annuler dernière",
      btnAddSource: "Ajouter un dossier…",
      btnAddRule: "+",
      btnSave: "Enregistrer",
      btnCancel: "Annuler",
      btnBrowse: "…",
      btnEdit: "Édit.",
      btnDel: "Suppr.",
      btnUp: "↑",
      btnDown: "↓",
      ready: "Prêt",
      hostMissing: "Host indisponible",
      refreshing: "Aperçu…",
      applying: "Application…",
      undoing: "Annulation…",
      fail: "Échec",
      previewFail: "Échec aperçu",
      emptyPreview: "Lancez un aperçu",
      nothing: "Rien à appliquer",
      confirmApply:
        "Appliquer {count} déplacement(s) ?\nVous pourrez annuler le dernier lot.",
      confirmUndo: "Annuler le dernier lot de déplacements ?",
      confirmDelRule: "Supprimer la règle « {name} » ?",
      done: "Terminé — {moved} déplacé(s), {skipped} ignoré(s)",
      undone: "Annulé — {count} fichier(s) restauré(s)",
      undoFail: "Échec annulation",
      previewMeta: "{move} à déplacer · {skipped} ignoré(s)",
      thSrc: "Source",
      thDest: "Destination",
      thRule: "Règle",
      filesCount: "{count} fichier(s)",
      missingFolder: "Dossier introuvable",
      ruleEditTitle: "Règle",
      ruleName: "Nom",
      rulePriority: "Priorité",
      ruleExts: "Extensions (séparées par espace)",
      ruleGlob: "Motif nom (optionnel)",
      ruleOlder: "Plus vieux que (jours, optionnel)",
      ruleDest: "Dossier destination",
      ruleEnabled: "Activée",
      saving: "Enregistrement…",
      saved: "Configuration enregistrée",
    },
    en: {
      featuresTitle: "Features",
      features:
        "Sort Downloads and watched folders by rules, with preview and undo.",
      privacy: "Mr-Aurevo-X does not collect your data. Local sorting only.",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      tagline: "Rules · preview · undo",
      title: "Organize",
      subtitle: "Pick sources, tune rules, preview, then apply.",
      sourcesTitle: "Sources",
      rulesTitle: "Rules",
      previewTitle: "Preview",
      btnPreview: "Preview",
      btnApply: "Apply",
      btnUndo: "Undo last",
      btnAddSource: "Add folder…",
      btnAddRule: "+",
      btnSave: "Save",
      btnCancel: "Cancel",
      btnBrowse: "…",
      btnEdit: "Edit",
      btnDel: "Del",
      btnUp: "↑",
      btnDown: "↓",
      ready: "Ready",
      hostMissing: "Host unavailable",
      refreshing: "Preview…",
      applying: "Applying…",
      undoing: "Undoing…",
      fail: "Failed",
      previewFail: "Preview failed",
      emptyPreview: "Run a preview",
      nothing: "Nothing to apply",
      confirmApply:
        "Apply {count} move(s)?\nYou can undo the last batch.",
      confirmUndo: "Undo the last move batch?",
      confirmDelRule: "Delete rule “{name}”?",
      done: "Done — {moved} moved, {skipped} skipped",
      undone: "Undone — {count} file(s) restored",
      undoFail: "Undo failed",
      previewMeta: "{move} to move · {skipped} skipped",
      thSrc: "Source",
      thDest: "Destination",
      thRule: "Rule",
      filesCount: "{count} file(s)",
      missingFolder: "Folder missing",
      ruleEditTitle: "Rule",
      ruleName: "Name",
      rulePriority: "Priority",
      ruleExts: "Extensions (space-separated)",
      ruleGlob: "Name pattern (optional)",
      ruleOlder: "Older than (days, optional)",
      ruleDest: "Destination folder",
      ruleEnabled: "Enabled",
      saving: "Saving…",
      saved: "Settings saved",
    },
  };

  let config = null;
  let previewItems = [];
  let previewFresh = false;
  let lang = "fr";

  function t(key, vars) {
    const pack = SUITE_I18N[lang] || SUITE_I18N.fr;
    let s = pack[key] || SUITE_I18N.fr[key] || key;
    if (vars) {
      Object.keys(vars).forEach((k) => {
        s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(vars[k]));
      });
    }
    return s;
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });
    const privacy = document.getElementById("privacyNote");
    if (privacy) {
      privacy.textContent =
        privacy.getAttribute(lang === "en" ? "data-privacy-en" : "data-privacy-fr") ||
        t("privacy");
    }
  }

  function api() {
    return window.pywebview && window.pywebview.api;
  }

  function setStatus(msg) {
    const el = document.getElementById("statusLine");
    if (el) el.textContent = msg;
  }

  function setUndoEnabled(on) {
    const btn = document.getElementById("btnUndo");
    if (btn) btn.disabled = !on;
  }

  function setApplyEnabled(on) {
    const btn = document.getElementById("btnApply");
    if (btn) btn.disabled = !on;
  }

  function markStale() {
    previewFresh = false;
    previewItems = [];
    setApplyEnabled(false);
  }

  async function persistConfig() {
    const a = api();
    if (!a) return false;
    setStatus(t("saving"));
    const res = await a.save_config(config);
    if (!res || !res.ok) {
      setStatus((res && res.error) || t("fail"));
      return false;
    }
    config = res.config;
    markStale();
    setStatus(t("saved"));
    return true;
  }

  function basename(p) {
    const s = String(p || "");
    const i = Math.max(s.lastIndexOf("\\"), s.lastIndexOf("/"));
    return i >= 0 ? s.slice(i + 1) : s;
  }

  function renderSources(statusList) {
    const root = document.getElementById("sourcesList");
    if (!root || !config) return;
    const byId = {};
    (statusList || []).forEach((s) => {
      byId[s.id] = s;
    });
    root.innerHTML = "";
    (config.sources || []).forEach((src) => {
      const st = byId[src.id] || {};
      const row = document.createElement("div");
      row.className = "source-row";
      const id = `src-${src.id}`;
      const label = document.createElement("label");
      label.htmlFor = id;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = id;
      cb.checked = src.enabled !== false;
      cb.addEventListener("change", async () => {
        src.enabled = cb.checked;
        await persistConfig();
        await refreshSources();
      });
      const text = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = basename(st.path || src.path) || src.id;
      const meta = document.createElement("span");
      meta.className = "meta";
      if (st.exists === false) {
        meta.textContent = t("missingFolder");
      } else {
        meta.textContent = `${t("filesCount", { count: st.fileCount || 0 })} — ${st.path || src.path}`;
      }
      text.appendChild(title);
      text.appendChild(meta);
      label.appendChild(cb);
      label.appendChild(text);
      // checkbox+text layout: put checkbox before text block
      label.style.display = "flex";
      label.style.gap = "8px";
      label.style.alignItems = "flex-start";
      row.appendChild(label);
      root.appendChild(row);
    });
  }

  function renderRules() {
    const root = document.getElementById("rulesList");
    if (!root || !config) return;
    const rules = [...(config.rules || [])].sort(
      (a, b) => (a.priority || 100) - (b.priority || 100)
    );
    root.innerHTML = "";
    rules.forEach((rule, idx) => {
      const row = document.createElement("div");
      row.className = "rule-row";
      const main = document.createElement("div");
      main.className = "rule-main";
      const title = document.createElement("strong");
      title.textContent = `${rule.enabled === false ? "○ " : "● "}${rule.name || rule.id}`;
      const meta = document.createElement("span");
      meta.className = "meta";
      const exts = ((rule.match && rule.match.extensions) || []).join(" ");
      const dest = (rule.action && rule.action.dest) || "";
      meta.textContent = `P${rule.priority || 100} · ${exts || (rule.match && rule.match.nameGlob) || "—"} → ${dest}`;
      main.appendChild(title);
      main.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "rule-actions";

      const mkBtn = (label, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn";
        b.textContent = label;
        b.addEventListener("click", fn);
        return b;
      };

      actions.appendChild(
        mkBtn(t("btnEdit"), () => openRuleDialog(rule))
      );
      actions.appendChild(
        mkBtn(t("btnUp"), async () => {
          await moveRule(rule.id, -1);
        })
      );
      actions.appendChild(
        mkBtn(t("btnDown"), async () => {
          await moveRule(rule.id, 1);
        })
      );
      actions.appendChild(
        mkBtn(t("btnDel"), async () => {
          if (!confirm(t("confirmDelRule", { name: rule.name || rule.id }))) return;
          config.rules = (config.rules || []).filter((r) => r.id !== rule.id);
          await persistConfig();
          renderRules();
        })
      );

      row.appendChild(main);
      row.appendChild(actions);
      root.appendChild(row);
      void idx;
    });
  }

  async function moveRule(id, delta) {
    const rules = [...(config.rules || [])].sort(
      (a, b) => (a.priority || 100) - (b.priority || 100)
    );
    const i = rules.findIndex((r) => r.id === id);
    if (i < 0) return;
    const j = i + delta;
    if (j < 0 || j >= rules.length) return;
    const tmp = rules[i].priority;
    rules[i].priority = rules[j].priority;
    rules[j].priority = tmp;
    // if equal priorities, nudge
    if (rules[i].priority === rules[j].priority) {
      rules[i].priority = (rules[i].priority || 100) + (delta < 0 ? -1 : 1);
    }
    config.rules = rules;
    await persistConfig();
    renderRules();
  }

  function renderPreview(plan) {
    const body = document.getElementById("previewBody");
    const meta = document.getElementById("previewMeta");
    if (!body) return;
    body.innerHTML = "";
    const items = (plan && plan.items) || [];
    const skipped = (plan && plan.counts && plan.counts.skipped) || 0;
    if (meta) {
      meta.textContent = t("previewMeta", {
        move: items.length,
        skipped,
      });
    }
    if (!items.length) {
      const tr = document.createElement("tr");
      tr.className = "empty-row";
      const td = document.createElement("td");
      td.colSpan = 3;
      td.textContent = t("emptyPreview");
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    items.forEach((it) => {
      const tr = document.createElement("tr");
      const td1 = document.createElement("td");
      td1.textContent = it.src;
      td1.title = it.src;
      const td2 = document.createElement("td");
      td2.textContent = it.dest;
      td2.title = it.dest;
      const td3 = document.createElement("td");
      td3.textContent = it.ruleName || it.ruleId || "";
      tr.appendChild(td1);
      tr.appendChild(td2);
      tr.appendChild(td3);
      body.appendChild(tr);
    });
  }

  async function refreshSources() {
    const a = api();
    if (!a) return;
    const res = await a.list_sources_status();
    if (res && res.ok) renderSources(res.sources);
  }

  function openRuleDialog(rule) {
    const dlg = document.getElementById("ruleDialog");
    const isNew = !rule;
    const r = rule || {
      id: "",
      name: "",
      enabled: true,
      priority: 100,
      match: { extensions: [] },
      action: { type: "move", dest: "%USERPROFILE%\\Documents\\InboxSort" },
    };
    document.getElementById("ruleId").value = r.id || "";
    document.getElementById("ruleName").value = r.name || "";
    document.getElementById("rulePriority").value = r.priority || 100;
    document.getElementById("ruleExts").value = ((r.match && r.match.extensions) || []).join(" ");
    document.getElementById("ruleGlob").value = (r.match && r.match.nameGlob) || "";
    document.getElementById("ruleOlder").value =
      r.match && r.match.olderThanDays != null ? r.match.olderThanDays : "";
    document.getElementById("ruleDest").value = (r.action && r.action.dest) || "";
    document.getElementById("ruleEnabled").checked = r.enabled !== false;
    document.getElementById("ruleDialogTitle").textContent = t("ruleEditTitle");
    dlg.dataset.mode = isNew ? "new" : "edit";
    dlg.showModal();
  }

  function parseExts(raw) {
    return String(raw || "")
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => (x.startsWith(".") ? x.toLowerCase() : `.${x.toLowerCase()}`));
  }

  async function saveRuleFromDialog(ev) {
    ev.preventDefault();
    const id = document.getElementById("ruleId").value;
    const name = document.getElementById("ruleName").value.trim();
    const priority = Number(document.getElementById("rulePriority").value || 100);
    const exts = parseExts(document.getElementById("ruleExts").value);
    const glob = document.getElementById("ruleGlob").value.trim();
    const olderRaw = document.getElementById("ruleOlder").value;
    const dest = document.getElementById("ruleDest").value.trim();
    const enabled = document.getElementById("ruleEnabled").checked;
    if (!name || !dest) return;

    const match = {};
    if (exts.length) match.extensions = exts;
    if (glob) match.nameGlob = glob;
    if (olderRaw !== "") match.olderThanDays = Number(olderRaw);

    const rule = {
      id: id || `r-${Date.now().toString(36)}`,
      name,
      enabled,
      priority,
      match,
      action: { type: "move", dest },
    };

    if (!config.rules) config.rules = [];
    const idx = config.rules.findIndex((r) => r.id === rule.id);
    if (idx >= 0) config.rules[idx] = rule;
    else config.rules.push(rule);

    document.getElementById("ruleDialog").close();
    await persistConfig();
    renderRules();
  }

  async function onPreview() {
    const a = api();
    if (!a) {
      setStatus(t("hostMissing"));
      return;
    }
    setStatus(t("refreshing"));
    setApplyEnabled(false);
    try {
      const res = await a.preview_sort(null);
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("previewFail"));
        return;
      }
      previewItems = res.items || [];
      previewFresh = true;
      renderPreview(res);
      setApplyEnabled(previewItems.length > 0);
      setUndoEnabled(!!res.canUndo);
      setStatus(
        previewItems.length
          ? t("previewMeta", {
              move: previewItems.length,
              skipped: (res.counts && res.counts.skipped) || 0,
            })
          : t("nothing")
      );
    } catch (e) {
      setStatus(t("previewFail"));
    }
  }

  async function onApply() {
    const a = api();
    if (!a || !previewFresh || !previewItems.length) {
      setStatus(t("nothing"));
      return;
    }
    if (!confirm(t("confirmApply", { count: previewItems.length }))) return;
    setStatus(t("applying"));
    try {
      const res = await a.apply_sort(previewItems, false);
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("fail"));
        return;
      }
      setUndoEnabled(!!res.canUndo);
      markStale();
      renderPreview({ items: [], counts: { skipped: 0 } });
      await refreshSources();
      setStatus(
        t("done", { moved: res.moved || 0, skipped: res.skipped || 0 })
      );
    } catch (e) {
      setStatus(t("fail"));
    }
  }

  async function onUndo() {
    const a = api();
    if (!a) return;
    if (!confirm(t("confirmUndo"))) return;
    setStatus(t("undoing"));
    try {
      const res = await a.undo_last();
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("undoFail"));
        setUndoEnabled(false);
        return;
      }
      setUndoEnabled(false);
      await refreshSources();
      setStatus(t("undone", { count: res.restored || 0 }));
    } catch (e) {
      setStatus(t("undoFail"));
    }
  }

  async function onAddSource() {
    const a = api();
    if (!a) return;
    const res = await a.pick_folder();
    if (!res || !res.ok || !res.path) return;
    const path = res.path;
    const id = `s-${Date.now().toString(36)}`;
    config.sources = config.sources || [];
    config.sources.push({
      id,
      path,
      enabled: true,
      includeSubfolders: false,
    });
    await persistConfig();
    await refreshSources();
  }

  async function boot() {
    applyI18n();
    const a = api();
    if (!a) {
      setStatus(t("hostMissing"));
      return;
    }
    const boot = await a.get_boot();
    if (boot && boot.language) {
      lang = boot.language === "en" ? "en" : "fr";
      document.documentElement.lang = lang;
    }
    if (boot && boot.accent) {
      document.documentElement.style.setProperty("--accent", boot.accent);
    }
    applyI18n();
    if (typeof window.SuiteBoot === "object" && window.SuiteBoot.apply) {
      try {
        window.SuiteBoot.apply({ language: lang, accent: boot && boot.accent });
      } catch (_) {}
    }

    const cfgRes = await a.get_config();
    if (!cfgRes || !cfgRes.ok) {
      setStatus((cfgRes && cfgRes.error) || t("fail"));
      return;
    }
    config = cfgRes.config;
    renderRules();
    await refreshSources();
    setUndoEnabled(!!(boot && boot.canUndo));
    setStatus(t("ready"));
  }

  function wire() {
    document.getElementById("btnPreview").addEventListener("click", onPreview);
    document.getElementById("btnApply").addEventListener("click", onApply);
    document.getElementById("btnUndo").addEventListener("click", onUndo);
    document.getElementById("btnAddSource").addEventListener("click", onAddSource);
    document.getElementById("btnAddRule").addEventListener("click", () => openRuleDialog(null));
    document.getElementById("btnCancelRule").addEventListener("click", () => {
      document.getElementById("ruleDialog").close();
    });
    document.getElementById("ruleForm").addEventListener("submit", saveRuleFromDialog);
    document.getElementById("btnPickDest").addEventListener("click", async () => {
      const a = api();
      if (!a) return;
      const res = await a.pick_folder();
      if (res && res.ok && res.path) {
        document.getElementById("ruleDest").value = res.path;
      }
    });
  }

  window.addEventListener("pywebviewready", () => {
    wire();
    boot();
  });

  // Dev fallback if opened in browser without host
  if (!window.pywebview) {
    document.addEventListener("DOMContentLoaded", () => {
      wire();
      applyI18n();
      setStatus(t("hostMissing"));
    });
  }
})();
