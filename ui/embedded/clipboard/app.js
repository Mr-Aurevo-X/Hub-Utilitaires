(() => {
  "use strict";

  const SUITE_I18N = {
  "fr": {
    "featuresTitle": "Fonctions",
    "features": "Historique local du presse-papiers. Recherche, épinglage, snippets et expansion live.",
    "privacy": "Mr-Aurevo-X ne collecte aucune donnée et n’utilise pas le réseau. Historique local uniquement.",
    "copyright": "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
    "hostMissing": "Host indisponible",
    "ready": "Prêt",
    "refreshing": "Actualisation…",
    "fail": "Échec",
    "empty": "Aucun historique — copiez du texte pour commencer.",
    "noFilter": "Aucun résultat pour ce filtre.",
    "clickCopy": "Cliquer pour copier",
    "copied": "Copié dans le presse-papiers",
    "copyFail": "Échec copie",
    "confirmClear": "Effacer l'historique local (les épinglés sont conservés) ?",
    "cleared": "Historique effacé",
    "newText": "Nouveau texte détecté",
    "metaCount": "{shown} / {total} entrée{s} · max 100",
    "pinned": "Épinglé",
    "unpinned": "Désépinglé",
    "pinFail": "Échec pin",
    "clearOnYes": "Effacer à la sortie : oui",
    "clearOnNo": "Effacer à la sortie : non",
    "appTitle": "ClipBoard",
    "subtitle": "Historique · snippets",
    "tabHistory": "Historique",
    "tabSnippets": "Snippets",
    "tagline": "Historique presse-papiers local",
    "btnRefresh": "Actualiser",
    "btnClear": "Effacer",
    "clearOnExitLabel": "Effacer à la sortie",
    "currentLabel": "Presse-papiers actuel",
    "loading": "Chargement…",
    "pinTitle": "Épingler / désépingler",
    "snippetsTitle": "Snippets",
    "snipListTitle": "Liste",
    "mergeNote": "Expansion live : trigger + Space / Enter / Tab.",
    "liveExpand": "Expansion live",
    "triggerLabel": "Trigger",
    "bodyLabel": "Texte expansé",
    "triggerPh": "ex: /sig",
    "bodyPh": "texte expansé",
    "saveSnip": "Enregistrer snip",
    "snipSaved": "Snip enregistré",
    "snipFail": "Échec enregistrement snip",
    "snipDeleted": "Snip supprimé",
    "snipEmpty": "Aucun snippet — ajoutez un trigger et un texte.",
    "liveOn": "Expansion live activée",
    "liveOff": "Expansion live désactivée"
  },
  "en": {
    "featuresTitle": "Features",
    "features": "Local clipboard history. Search, pin entries, snippets and live expand.",
    "privacy": "Mr-Aurevo-X does not collect your data and does not use the network. Local history only.",
    "copyright": "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
    "hostMissing": "Host unavailable",
    "ready": "Ready",
    "refreshing": "Refreshing…",
    "fail": "Failed",
    "empty": "No history yet — copy some text to get started.",
    "noFilter": "No results for this filter.",
    "clickCopy": "Click to copy",
    "copied": "Copied to clipboard",
    "copyFail": "Copy failed",
    "confirmClear": "Clear local history (pinned items are kept)?",
    "cleared": "History cleared",
    "newText": "New text detected",
    "metaCount": "{shown} / {total} entr{s} · max 100",
    "pinned": "Pinned",
    "unpinned": "Unpinned",
    "pinFail": "Pin failed",
    "clearOnYes": "Clear on exit: yes",
    "clearOnNo": "Clear on exit: no",
    "appTitle": "ClipBoard",
    "subtitle": "History · snippets",
    "tabHistory": "History",
    "tabSnippets": "Snippets",
    "tagline": "Local clipboard history",
    "btnRefresh": "Refresh",
    "btnClear": "Clear",
    "clearOnExitLabel": "Clear on exit",
    "currentLabel": "Current clipboard",
    "loading": "Loading…",
    "pinTitle": "Pin / unpin",
    "snippetsTitle": "Snippets",
    "snipListTitle": "List",
    "mergeNote": "Live expand: trigger + Space / Enter / Tab.",
    "liveExpand": "Live expand",
    "triggerLabel": "Trigger",
    "bodyLabel": "Expanded text",
    "triggerPh": "e.g. /sig",
    "bodyPh": "expanded text",
    "saveSnip": "Save snip",
    "snipSaved": "Snip saved",
    "snipFail": "Failed to save snip",
    "snipDeleted": "Snip deleted",
    "snipEmpty": "No snippets — add a trigger and text.",
    "liveOn": "Live expand enabled",
    "liveOff": "Live expand disabled"
  }
};

  let suiteLang = "fr";
  const t = (key) => (SUITE_I18N[suiteLang] && SUITE_I18N[suiteLang][key]) || SUITE_I18N.fr[key] || key;

  async function bootSuite(api) {
    const suite = window.MrAurevoXSuite;
    if (!suite) {
      if (api && api.get_suite_accent) {
        try {
          const a = await api.get_suite_accent();
          if (a && a.accent) applyAccent(a.accent);
        } catch (_) {}
      }
      return "fr";
    }
    const settings = await suite.loadSuiteSettings(api);
    suiteLang = settings.language === "en" ? "en" : "fr";
    suite.applyAccent(settings.accent);
    suite.applyI18n(suiteLang, SUITE_I18N);
    return suiteLang;
  }

  const el = {
    meta: document.getElementById("meta"),
    status: document.getElementById("status"),
    history: document.getElementById("history"),
    currentText: document.getElementById("currentText"),
    btnRefresh: document.getElementById("btnRefresh"),
    btnClear: document.getElementById("btnClear"),
    filter: document.getElementById("filter"),
    clearOnExit: document.getElementById("clearOnExit"),
  };

  let items = [];
  let timer = null;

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
    el.status.textContent = text || "";
    el.status.classList.toggle("error", !!isError);
  }

  function showTab(id) {
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      const on = btn.getAttribute("data-tab") === id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".hub-panel").forEach((panel) => {
      const on = panel.getAttribute("data-panel") === id;
      panel.classList.toggle("active", on);
      if (on) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
  }

  function wireTabs() {
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      btn.addEventListener("click", () => showTab(btn.getAttribute("data-tab")));
    });
  }

  function preview(text) {
    const s = String(text || "");
    if (s.length <= 280) return s;
    return s.slice(0, 280) + "…";
  }

  function filtered() {
    const q = (el.filter && el.filter.value ? el.filter.value : "").trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => String(it.text || "").toLowerCase().includes(q));
  }

  function render() {
    const list = filtered();
    el.history.innerHTML = "";
    if (!list.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = items.length ? t("noFilter") : t("empty");
      el.history.appendChild(li);
      el.meta.textContent = t("metaCount")
        .replace("{shown}", String(list.length))
        .replace("{total}", String(items.length))
        .replace("{s}", list.length === 1 ? "" : "s");
      return;
    }
    list.forEach((it) => {
      const li = document.createElement("li");
      if (it.pinned) li.classList.add("pinned");
      li.innerHTML =
        `<button type="button" class="pin-btn" title="${escapeHtml(t("pinTitle"))}"></button>` +
        `<span class="ts"></span><span class="snippet"></span>`;
      const pinBtn = li.querySelector(".pin-btn");
      pinBtn.textContent = it.pinned ? "★" : "☆";
      pinBtn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const api = await apiReady();
        if (!api || !api.pin_item) return setStatus(t("hostMissing"), true);
        const res = await api.pin_item(it.id, !it.pinned);
        if (res && res.ok) {
          it.pinned = !it.pinned;
          setStatus(it.pinned ? t("pinned") : t("unpinned"));
          const hist = await api.get_history();
          if (hist && hist.ok) items = hist.items || [];
          render();
        } else {
          setStatus((res && res.error) || t("pinFail"), true);
        }
      });
      li.querySelector(".ts").textContent = it.ts || "";
      li.querySelector(".snippet").textContent = preview(it.text);
      li.title = t("clickCopy");
      li.addEventListener("click", async () => {
        const api = await apiReady();
        if (!api) return setStatus(t("hostMissing"), true);
        const res = await api.copy_text(it.text);
        if (res && res.ok) {
          el.currentText.textContent = it.text || "—";
          setStatus(t("copied"));
        } else {
          setStatus((res && res.error) || t("copyFail"), true);
        }
      });
      el.history.appendChild(li);
    });
    el.meta.textContent = t("metaCount").replace("{shown}", String(list.length)).replace("{total}", String(items.length)).replace("{s}", items.length > 1 ? "s" : "");
  }

  async function tick() {
    const api = await apiReady();
    if (!api) {
      setStatus(t("hostMissing"), true);
      return;
    }
    try {
      const poll = await api.poll_clipboard();
      if (poll && poll.ok) {
        el.currentText.textContent = poll.text || "—";
        if (poll.changed) setStatus(t("newText"));
      }
      const hist = await api.get_history();
      if (hist && hist.ok) {
        items = hist.items || [];
        render();
      }
    } catch (e) {
      setStatus(String(e.message || e), true);
    }
  }

  /* Snippets + live expand */
  async function refreshSnippets(api) {
    const list = document.getElementById("snipList");
    if (!list || !api || !api.list_snippets) return;
    const res = await api.list_snippets();
    const live = document.getElementById("liveExpand");
    if (live && res) live.checked = !!res.liveEnabled;
    list.innerHTML = "";
    const itemsSnip = (res && res.items) || [];
    if (!itemsSnip.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = t("snipEmpty");
      list.appendChild(li);
      return;
    }
    itemsSnip.forEach((it) => {
      const li = document.createElement("li");
      const text = document.createElement("span");
      text.className = "snip-text";
      text.textContent = (it.trigger || "") + " → " + String(it.body || "").slice(0, 60);
      text.title = String(it.body || "");
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn";
      del.textContent = "×";
      del.onclick = async () => {
        await api.delete_snippet(it.id);
        setStatus(t("snipDeleted"));
        refreshSnippets(api);
      };
      li.appendChild(text);
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  function wireSnippets() {
    const live = document.getElementById("liveExpand");
    if (live) {
      live.addEventListener("change", async () => {
        const api = await apiReady();
        if (!api || !api.set_live_expand) return setStatus(t("hostMissing"), true);
        await api.set_live_expand(!!live.checked);
        setStatus(live.checked ? t("liveOn") : t("liveOff"));
      });
    }
    const save = document.getElementById("snipSave");
    if (save) {
      save.addEventListener("click", async () => {
        const api = await apiReady();
        if (!api || !api.save_snippet) return setStatus(t("hostMissing"), true);
        const trigger = (document.getElementById("snipTrigger") && document.getElementById("snipTrigger").value) || "";
        const body = (document.getElementById("snipBody") && document.getElementById("snipBody").value) || "";
        const r = await api.save_snippet(trigger, body);
        if (r && r.ok) {
          setStatus(t("snipSaved"));
          if (document.getElementById("snipTrigger")) document.getElementById("snipTrigger").value = "";
          if (document.getElementById("snipBody")) document.getElementById("snipBody").value = "";
          await refreshSnippets(api);
        } else {
          setStatus((r && r.error) || t("snipFail"), true);
        }
      });
    }
  }

  el.btnRefresh.addEventListener("click", () => tick());
  if (el.filter) {
    el.filter.addEventListener("input", render);
  }
  if (el.clearOnExit) {
    el.clearOnExit.addEventListener("change", async () => {
      const api = await apiReady();
      if (!api || !api.set_app_settings) return;
      const res = await api.set_app_settings(!!el.clearOnExit.checked);
      if (res && res.ok) {
        setStatus(el.clearOnExit.checked ? t("clearOnYes") : t("clearOnNo"));
      }
    });
  }
  el.btnClear.addEventListener("click", async () => {
    if (!confirm(t("confirmClear"))) return;
    const api = await apiReady();
    if (!api) return setStatus(t("hostMissing"), true);
    const res = await api.clear_history();
    if (res && res.ok) {
      const hist = await api.get_history();
      items = (hist && hist.items) || [];
      render();
      setStatus(t("cleared"));
    } else {
      setStatus((res && res.error) || t("fail"), true);
    }
  });

  (async () => {
    wireTabs();
    wireSnippets();
    const api = await apiReady();
    await bootSuite(api);
    if (api && api.get_app_settings) {
      try {
        const s = await api.get_app_settings();
        if (s && s.ok && el.clearOnExit) el.clearOnExit.checked = !!s.clearOnExit;
      } catch (_) {}
    }
    await tick();
    if (api) await refreshSnippets(api);
    timer = setInterval(tick, 1500);
  })();
})();
