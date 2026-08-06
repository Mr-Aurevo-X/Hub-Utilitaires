(() => {
  "use strict";

  const SUITE_I18N = {
  "fr": {
    "featuresTitle": "Fonctions",
    "features": "Renommage par lots : préfixe, suffixe, numérotation {n}/{n:03d}, aperçu et annulation du dernier lot.",
    "privacy": "Mr-Aurevo-X ne collecte aucune donnée. Renommage local uniquement.",
    "copyright": "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
    "hostMissing": "Host indisponible",
    "ready": "Prêt",
    "refreshing": "Aperçu…",
    "fail": "Échec",
    "previewFail": "Échec aperçu",
    "needFolder": "Choisissez un dossier",
    "applicable": "{count} renommage(s) applicable(s)",
    "nothing": "Rien à appliquer",
    "confirmApply": "Appliquer {count} renommage(s) ?\nVous pourrez annuler le dernier lot.",
    "applying": "Application…",
    "done": "Terminé — {renamed} renommé(s), {skipped} ignoré(s)",
    "confirmUndo": "Annuler le dernier lot de renommages ?",
    "undoFail": "Échec annulation",
    "undone": "Annulé — {count} fichier(s) restauré(s)",
    "skipped": "Ignoré",
    "unchanged": "Inchangé",
    "title": "Renommer",
    "tagline": "Lot · motifs · aperçu",
    "subtitle": "Préfixe, remplacement, regex ou date (mtime) — aperçu avant application.",
    "folderTitle": "Dossier",
    "modeTitle": "Mode",
    "previewTitle": "Aperçu",
    "btnPick": "Dossier",
    "btnPickFolder": "Choisir un dossier…",
    "btnPreview": "Aperçu",
    "btnApply": "Appliquer",
    "btnUndo": "Annuler dernier lot",
    "noFolder": "Aucun dossier sélectionné",
    "typeLabel": "Type",
    "prefixLabel": "Préfixe",
    "suffixLabel": "Suffixe",
    "patternLabel": "Motif / modèle",
    "replLabel": "Remplacement",
    "modePrefix": "Préfixe / suffixe",
    "modeReplace": "Remplacer",
    "modeRegex": "Regex",
    "modeDate": "Préfixe date (mtime)",
    "modeNumber": "Numérotation {n}",
    "phPrefix": "ex. NEW_",
    "phSuffix": "ex. _v2",
    "phPattern": "texte, regex ou photo_{n:03d}",
    "phRepl": "nouveau texte",
    "thOld": "Ancien",
    "thNew": "Nouveau",
    "thState": "État",
    "filterPh": "Filtrer…",
    "loading": "Chargement…",
    "hintPrefix": "Ajoute un préfixe et/ou un suffixe au nom (extension conservée).",
    "hintReplace": "Remplace toutes les occurrences du motif dans le nom de fichier.",
    "hintRegex": "Substitution regex Python (re.sub) sur le nom de fichier.",
    "hintDate": "Préfixe YYYY-MM-DD_ basé sur la date de modification (mtime).",
    "hintNumber": "Modèle avec {n} ou {n:03d}. Si absent, _{n:03d} est ajouté automatiquement.",
    "emptyState": "Aucun aperçu — choisissez un dossier",
    "emptyPreview": "Aucun fichier à renommer",
    "previewMeta": "({applicable} applicable(s) / {count})",
    "okLabel": "OK"
  },
  "en": {
    "featuresTitle": "Features",
    "features": "Batch rename: prefix, suffix, numbering {n}/{n:03d}, preview, and undo last batch.",
    "privacy": "Mr-Aurevo-X does not collect your data. Local rename only.",
    "copyright": "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
    "hostMissing": "Host unavailable",
    "ready": "Ready",
    "refreshing": "Preview…",
    "fail": "Failed",
    "previewFail": "Preview failed",
    "needFolder": "Choose a folder",
    "applicable": "{count} rename(s) applicable",
    "nothing": "Nothing to apply",
    "confirmApply": "Apply {count} rename(s)?\nYou can undo the last batch.",
    "applying": "Applying…",
    "done": "Done — {renamed} renamed, {skipped} skipped",
    "confirmUndo": "Undo the last rename batch?",
    "undoFail": "Undo failed",
    "undone": "Undone — {count} file(s) restored",
    "skipped": "Skipped",
    "unchanged": "Unchanged",
    "title": "Rename",
    "tagline": "Batch · patterns · preview",
    "subtitle": "Prefix, replace, regex, or date (mtime) — preview before apply.",
    "folderTitle": "Folder",
    "modeTitle": "Mode",
    "previewTitle": "Preview",
    "btnPick": "Folder",
    "btnPickFolder": "Choose a folder…",
    "btnPreview": "Preview",
    "btnApply": "Apply",
    "btnUndo": "Undo last batch",
    "noFolder": "No folder selected",
    "typeLabel": "Type",
    "prefixLabel": "Prefix",
    "suffixLabel": "Suffix",
    "patternLabel": "Pattern / template",
    "replLabel": "Replacement",
    "modePrefix": "Prefix / suffix",
    "modeReplace": "Replace",
    "modeRegex": "Regex",
    "modeDate": "Date prefix (mtime)",
    "modeNumber": "Numbering {n}",
    "phPrefix": "e.g. NEW_",
    "phSuffix": "e.g. _v2",
    "phPattern": "text, regex, or photo_{n:03d}",
    "phRepl": "new text",
    "thOld": "Old",
    "thNew": "New",
    "thState": "State",
    "filterPh": "Filter…",
    "loading": "Loading…",
    "hintPrefix": "Adds a prefix and/or suffix to the name (extension kept).",
    "hintReplace": "Replaces all occurrences of the pattern in the file name.",
    "hintRegex": "Python regex substitution (re.sub) on the file name.",
    "hintDate": "YYYY-MM-DD_ prefix based on modification date (mtime).",
    "hintNumber": "Pattern with {n} or {n:03d}. If missing, _{n:03d} is appended.",
    "emptyState": "No preview — choose a folder",
    "emptyPreview": "No files to rename",
    "previewMeta": "({applicable} applicable / {count})",
    "okLabel": "OK"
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

  const el = {
    btnPick: document.getElementById("btnPick"),
    btnPreview: document.getElementById("btnPreview"),
    btnApply: document.getElementById("btnApply"),
    btnUndo: document.getElementById("btnUndo"),
    folderPath: document.getElementById("folderPath"),
    mode: document.getElementById("mode"),
    prefix: document.getElementById("prefix"),
    suffix: document.getElementById("suffix"),
    pattern: document.getElementById("pattern"),
    replacement: document.getElementById("replacement"),
    modeHint: document.getElementById("modeHint"),
    previewMeta: document.getElementById("previewMeta"),
    filter: document.getElementById("filter"),
    tbody: document.getElementById("tbody"),
    status: document.getElementById("status"),
  };

  const HINTS = () => ({
    prefix_suffix: t("hintPrefix"),
    replace: t("hintReplace"),
    regex: t("hintRegex"),
    date_prefix: t("hintDate"),
    numbering: t("hintNumber"),
  });

  const state = {
    folder: null,
    ops: [],
  };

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

  function setStatus(text, isError) {
    el.status.textContent = text || "";
    el.status.classList.toggle("error", !!isError);
  }

  async function setStatusBusy(text, isError) {
    setStatus(text, isError);
    if (window.SuiteProgress) window.SuiteProgress.setBusy(text || "…");
    await new Promise((r) => setTimeout(r, 40));
  }

  function clearProgress() {
    if (window.SuiteProgress) window.SuiteProgress.forceClear();
  }

  function syncModeFields() {
    const mode = el.mode.value;
    el.modeHint.textContent = HINTS()[mode] || "";
    document.querySelectorAll(".mode-field").forEach((node) => {
      const modes = (node.getAttribute("data-modes") || "").split(/\s+/);
      node.hidden = !modes.includes(mode);
    });
  }

  async function syncUndoButton() {
    if (!el.btnUndo) return;
    const api = await apiReady();
    if (!api || !api.can_undo) {
      el.btnUndo.disabled = true;
      return;
    }
    try {
      const res = await api.can_undo();
      el.btnUndo.disabled = !(res && res.canUndo);
    } catch (_) {
      el.btnUndo.disabled = true;
    }
  }

  function filteredOps() {
    const q = (el.filter && el.filter.value || "").trim().toLowerCase();
    if (!q) return (state.ops || []).slice();
    return (state.ops || []).filter((op) =>
      [op.oldName, op.newName, op.reason].some((v) => String(v || "").toLowerCase().includes(q))
    );
  }

  function renderOps() {
    el.tbody.innerHTML = "";
    const ops = filteredOps();
    if (!ops.length) {
      const tr = document.createElement("tr");
      tr.className = "empty-row";
      const td = document.createElement("td");
      td.colSpan = 3;
      td.textContent = state.folder ? t("emptyPreview") : t("emptyState");
      tr.appendChild(td);
      el.tbody.appendChild(tr);
      return;
    }
    ops.forEach((op) => {
      const tr = document.createElement("tr");
      if (op.skip) tr.classList.add("skip");
      else if (op.changed) tr.classList.add("changed");
      const tdOld = document.createElement("td");
      tdOld.textContent = op.oldName || "";
      tdOld.title = op.src || "";
      const tdNew = document.createElement("td");
      tdNew.textContent = op.newName || "";
      tdNew.title = op.dst || "";
      const tdState = document.createElement("td");
      let label = "—";
      if (op.skip) label = op.reason || t("skipped");
      else if (op.changed) label = t("okLabel");
      else label = op.reason || t("unchanged");
      tdState.textContent = label;
      tr.appendChild(tdOld);
      tr.appendChild(tdNew);
      tr.appendChild(tdState);
      el.tbody.appendChild(tr);
    });
  }

  async function runPreview() {
    if (!state.folder) {
      setStatus(t("needFolder"), true);
      return;
    }
    const api = await apiReady();
    if (!api) return setStatus(t("hostMissing"), true);
    await setStatusBusy(t("refreshing"));
    const res = await api.preview_rename(
      state.folder,
      el.mode.value,
      el.pattern.value || "",
      el.replacement.value || "",
      el.prefix.value || "",
      el.suffix.value || ""
    );
    if (!res || !res.ok) {
      setStatus((res && res.error) || t("previewFail"), true);
      el.btnApply.disabled = true;
      return;
    }
    state.ops = res.ops || [];
    renderOps();
    el.previewMeta.textContent = t("previewMeta")
      .replace("{applicable}", String(res.applicable || 0))
      .replace("{count}", String(res.count || 0));
    el.btnApply.disabled = !(res.applicable > 0);
    setStatus(t("applicable").replace("{count}", String(res.applicable || 0)));
    await syncUndoButton();
  }

  el.btnPick.addEventListener("click", async () => {
    const api = await apiReady();
    if (!api) return setStatus(t("hostMissing"), true);
    const pick = await api.pick_folder();
    if (!pick || !pick.ok) return setStatus((pick && pick.error) || t("fail"), true);
    if (!pick.path) return;
    state.folder = pick.path;
    el.folderPath.textContent = pick.path;
    await runPreview();
  });

  el.btnPreview.addEventListener("click", () => {
    runPreview();
  });

  el.btnApply.addEventListener("click", async () => {
    const applicable = (state.ops || []).filter((o) => o.changed && !o.skip);
    if (!applicable.length) {
      setStatus(t("nothing"), true);
      return;
    }
    const ok = window.confirm(t("confirmApply").replace("{count}", String(applicable.length)));
    if (!ok) return;
    const api = await apiReady();
    if (!api) return setStatus(t("hostMissing"), true);
    await setStatusBusy(t("applying"));
    const payload = applicable.map((o) => ({ src: o.src, dst: o.dst }));
    const res = await api.apply_rename(payload, false);
    if (!res || !res.ok) {
      setStatus((res && res.error) || t("fail"), true);
      return;
    }
    setStatus(t("done").replace("{renamed}", String(res.renamed || 0)).replace("{skipped}", String(res.skipped || 0)));
    await syncUndoButton();
    await runPreview();
  });

  if (el.btnUndo) {
    el.btnUndo.addEventListener("click", async () => {
      if (!confirm(t("confirmUndo"))) return;
      const api = await apiReady();
      if (!api || !api.undo_last_rename) return setStatus(t("hostMissing"), true);
      await setStatusBusy(t("loading"));
      const res = await api.undo_last_rename();
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("undoFail"), true);
        return;
      }
      setStatus(t("undone").replace("{count}", String(res.restored || 0)));
      await syncUndoButton();
      if (state.folder) await runPreview();
    });
  }

  el.mode.addEventListener("change", () => {
    syncModeFields();
    if (state.folder) runPreview();
  });

  ["prefix", "suffix", "pattern", "replacement"].forEach((id) => {
    el[id].addEventListener("change", () => {
      if (state.folder) runPreview();
    });
  });

  if (el.filter) el.filter.addEventListener("input", renderOps);

  syncModeFields();
  renderOps();

  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    await syncUndoButton();
    setStatus(t("ready"));
  })();
})();
