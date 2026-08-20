/**
 * Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 * Author: Mr-Aurevo-X | https://github.com/Mr-Aurevo-X
 */
/**
 * UtilKit — native DOM in-hub module (H7, no iframe).
 * Segments: TextLab · ClipBoard · PassGen · HotkeyList · FocusBlock
 *           LinkKit · Trad-X · PdfKit · ZipTools · Renamer · InboxSort · ShellKit
 */
import { mountModuleShell, waitNs, esc, apiNs } from "./_in_hub.js";

const SEGMENTS = [
  { id: "textlab",   label: "TextLab" },
  { id: "clipboard", label: "ClipBoard" },
  { id: "passgen",   label: "PassGen" },
  { id: "hotkeylist",label: "HotkeyList" },
  { id: "focusblock",label: "FocusBlock" },
  { id: "linkkit",   label: "LinkKit" },
  { id: "tradx",     label: "Trad-X" },
  { id: "pdfkit",    label: "PdfKit" },
  { id: "ziptools",  label: "ZipTools" },
  { id: "renamer",   label: "Renamer" },
  { id: "inboxsort", label: "InboxSort" },
  { id: "shellkit",  label: "ShellKit" },
];

// ─── segment renderers ────────────────────────────────────────────────────────

async function renderTextLab(body, setStatus) {
  body.innerHTML = `
    <div class="panel">
      <div class="toolbar-row" style="margin-bottom:10px;">
        <select id="tlMode" style="width:140px;">
          <option value="json">JSON format</option>
          <option value="b64enc">Base64 encode</option>
          <option value="b64dec">Base64 decode</option>
          <option value="uuid">Nouveau UUID</option>
          <option value="regex">Test regex</option>
          <option value="diff">Diff textes</option>
        </select>
        <button class="btn accent" id="tlRun">Exécuter</button>
        <button class="btn ghost" id="tlCopy" style="margin-left:auto;">📋 Copier</button>
      </div>
      <div id="tlInputArea">
        <textarea id="tlInput" style="width:100%;height:90px;resize:vertical;background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text);font:inherit;font-size:0.84rem;"></textarea>
        <div id="tlExtra" style="margin-top:6px;display:none;">
          <input id="tlInput2" type="text" placeholder="(texte B — pour diff)" style="width:100%;"/>
        </div>
        <div id="tlRegexRow" style="margin-top:6px;display:none;" class="toolbar-row">
          <input id="tlPattern" type="text" placeholder="Pattern regex" style="flex:1;"/>
          <input id="tlFlags" type="text" placeholder="flags (gim…)" style="width:80px;"/>
        </div>
      </div>
      <div id="tlResult" class="meta" style="margin-top:10px;min-height:48px;white-space:pre-wrap;font-family:var(--mono,monospace);background:var(--bg0);padding:8px;border-radius:8px;border:1px solid var(--border);max-height:180px;overflow:auto;"></div>
    </div>`;

  const modeEl = body.querySelector("#tlMode");
  const inputEl = body.querySelector("#tlInput");
  const input2El = body.querySelector("#tlInput2");
  const extraEl = body.querySelector("#tlExtra");
  const patternEl = body.querySelector("#tlPattern");
  const flagsEl = body.querySelector("#tlFlags");
  const regexRowEl = body.querySelector("#tlRegexRow");
  const resultEl = body.querySelector("#tlResult");
  const runBtn = body.querySelector("#tlRun");
  const copyBtn = body.querySelector("#tlCopy");

  modeEl.addEventListener("change", () => {
    const m = modeEl.value;
    extraEl.style.display = m === "diff" ? "" : "none";
    regexRowEl.style.display = m === "regex" ? "" : "none";
    inputEl.placeholder = m === "regex" ? "Texte à tester" : m === "diff" ? "Texte A" : "Texte d'entrée";
  });

  runBtn.addEventListener("click", async () => {
    const api = apiNs("utilkit.textlab");
    if (!api) { setStatus("API textlab indisponible", "error"); return; }
    const m = modeEl.value;
    const text = inputEl.value;
    setStatus("…");
    let res;
    try {
      if (m === "json") {
        res = await api.format_json(text, "pretty", 2);
        resultEl.textContent = res?.ok ? res.result || res.text || text : ("Erreur: " + (res?.error || "?"));
      } else if (m === "b64enc") {
        res = await api.b64_encode(text);
        resultEl.textContent = res?.ok ? res.result || res.encoded || "" : ("Erreur: " + (res?.error || "?"));
      } else if (m === "b64dec") {
        res = await api.b64_decode(text);
        resultEl.textContent = res?.ok ? res.result || res.decoded || "" : ("Erreur: " + (res?.error || "?"));
      } else if (m === "uuid") {
        res = await api.new_uuid(4);
        resultEl.textContent = res?.ok ? res.uuid || res.result || "" : ("Erreur: " + (res?.error || "?"));
      } else if (m === "regex") {
        res = await api.test_regex(patternEl.value, text, flagsEl.value);
        if (res?.ok) {
          const matches = res.matches || res.result || [];
          resultEl.textContent = matches.length ? `${matches.length} correspondance(s):\n` + matches.map(m => JSON.stringify(m)).join("\n") : "Aucune correspondance";
        } else resultEl.textContent = "Erreur: " + (res?.error || "?");
      } else if (m === "diff") {
        res = await api.diff_texts(text, input2El.value, 3);
        resultEl.textContent = res?.ok ? (res.diff || res.result || "(identiques)") : ("Erreur: " + (res?.error || "?"));
      }
      setStatus(res?.ok ? "" : "Erreur", res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  copyBtn.addEventListener("click", () => {
    const t = resultEl.textContent;
    if (t) navigator.clipboard?.writeText(t).catch(() => {});
    setStatus("Copié", "ok");
    setTimeout(() => setStatus(""), 1500);
  });
}

let _cbPollTimer = null;

function _stopClipBoardPoll() {
  if (_cbPollTimer) {
    clearInterval(_cbPollTimer);
    _cbPollTimer = null;
  }
}

async function renderClipBoard(body, setStatus, askConfirm) {
  _stopClipBoardPoll();
  body.innerHTML = `
    <div class="toolbar-row" style="margin-bottom:10px;gap:6px;">
      <button type="button" class="btn accent hub-seg-btn is-active" data-cb-tab="history">Historique</button>
      <button type="button" class="btn hub-seg-btn" data-cb-tab="snippets">Snippets</button>
    </div>

    <div id="cbPanelHistory">
      <div class="panel" style="margin-bottom:8px;">
        <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <button class="btn accent" id="cbRefresh">🔄 Actualiser</button>
          <input id="cbFilter" type="search" placeholder="Filtrer…" style="flex:1;min-width:140px;"/>
          <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;margin-left:auto;">
            <input type="checkbox" id="cbClearOnExit"/> Effacer à la sortie
          </label>
          <button class="btn ghost" id="cbClear">🗑 Effacer</button>
        </div>
        <p class="meta" style="margin-bottom:6px;">Presse-papiers actuel : <span id="cbCurrent">—</span></p>
        <div id="cbList" class="table-wrap" style="max-height:240px;overflow:auto;"></div>
        <p class="meta" id="cbMeta" style="margin-top:6px;"></p>
      </div>
      <div class="panel">
        <div class="toolbar-row">
          <input id="cbText" type="text" placeholder="Texte à copier…" style="flex:1;"/>
          <button class="btn accent" id="cbCopyBtn">📋 Copier</button>
        </div>
      </div>
    </div>

    <div id="cbPanelSnippets" hidden>
      <div class="panel" style="margin-bottom:8px;">
        <div class="toolbar-row" style="margin-bottom:8px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;">
            <input type="checkbox" id="cbLiveExpand"/> Expansion live
          </label>
          <span class="meta" style="margin-left:8px;">Trigger + Space / Enter / Tab</span>
        </div>
        <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <input id="cbSnipTrigger" type="text" placeholder="ex: /sig" style="width:120px;"/>
          <input id="cbSnipBody" type="text" placeholder="Texte expansé…" style="flex:1;min-width:160px;"/>
          <button class="btn accent" id="cbSnipSave">Enregistrer snip</button>
        </div>
        <div id="cbSnipList" class="table-wrap" style="max-height:240px;overflow:auto;"></div>
      </div>
    </div>`;

  const listEl = body.querySelector("#cbList");
  const snipListEl = body.querySelector("#cbSnipList");
  const currentEl = body.querySelector("#cbCurrent");
  const metaEl = body.querySelector("#cbMeta");
  const filterEl = body.querySelector("#cbFilter");
  const clearOnExitEl = body.querySelector("#cbClearOnExit");
  const liveEl = body.querySelector("#cbLiveExpand");
  const panelHist = body.querySelector("#cbPanelHistory");
  const panelSnip = body.querySelector("#cbPanelSnippets");
  let items = [];

  function showTab(tab) {
    const isHist = tab === "history";
    panelHist.hidden = !isHist;
    panelSnip.hidden = isHist;
    body.querySelectorAll("[data-cb-tab]").forEach((btn) => {
      const on = btn.getAttribute("data-cb-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.classList.toggle("accent", on);
    });
  }

  body.querySelectorAll("[data-cb-tab]").forEach((btn) => {
    btn.addEventListener("click", () => showTab(btn.getAttribute("data-cb-tab")));
  });

  function preview(text) {
    const s = String(text || "");
    return s.length <= 160 ? s : s.slice(0, 160) + "…";
  }

  function filtered() {
    const q = (filterEl.value || "").trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => String(it.text || "").toLowerCase().includes(q));
  }

  function renderHistory() {
    const list = filtered();
    if (!list.length) {
      listEl.innerHTML = `<p class="empty-state">${items.length ? "Aucun résultat pour ce filtre." : "Aucun historique — copiez du texte pour commencer."}</p>`;
    } else {
      listEl.innerHTML = `<table class="data"><thead><tr><th style="width:36px;"></th><th>Texte</th><th style="width:140px;">Date</th></tr></thead><tbody>
        ${list.map((it) => `<tr data-id="${esc(it.id || "")}" class="${it.pinned ? "pinned" : ""}">
          <td><button type="button" class="btn ghost" data-pin="${esc(it.id || "")}" title="Épingler / désépingler" style="padding:2px 8px;">${it.pinned ? "★" : "☆"}</button></td>
          <td class="wrap" style="max-width:360px;cursor:pointer;" data-copy="${esc(it.text || "")}">${esc(preview(it.text))}</td>
          <td class="meta">${esc((it.ts || "").slice(0, 19))}</td>
        </tr>`).join("")}
      </tbody></table>`;
      listEl.querySelectorAll("[data-copy]").forEach((td) => {
        td.addEventListener("click", async () => {
          const api = apiNs("utilkit.clipboard");
          if (!api) return;
          const res = await api.copy_text(td.getAttribute("data-copy"));
          if (res?.ok) {
            currentEl.textContent = td.getAttribute("data-copy") || "—";
            setStatus("Copié dans le presse-papiers", "ok");
          } else setStatus(res?.error || "Échec copie", "error");
        });
      });
      listEl.querySelectorAll("[data-pin]").forEach((btn) => {
        btn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const api = apiNs("utilkit.clipboard");
          const id = btn.getAttribute("data-pin");
          const it = items.find((x) => x.id === id);
          if (!api || !it) return;
          const res = await api.pin_item(id, !it.pinned);
          if (res?.ok) {
            setStatus(it.pinned ? "Désépinglé" : "Épinglé", "ok");
            const hist = await api.get_history();
            if (hist?.ok) items = hist.items || [];
            renderHistory();
          } else setStatus(res?.error || "Échec pin", "error");
        });
      });
    }
    metaEl.textContent = `${list.length} / ${items.length} entrée${items.length === 1 ? "" : "s"} · max 100`;
  }

  async function refreshSnippets() {
    const api = apiNs("utilkit.clipboard");
    if (!api?.list_snippets) {
      snipListEl.innerHTML = '<p class="empty-state">API indisponible</p>';
      return;
    }
    try {
      const res = await api.list_snippets();
      if (liveEl && res) liveEl.checked = !!res.liveEnabled;
      const snips = res?.items || [];
      if (!snips.length) {
        snipListEl.innerHTML = '<p class="empty-state">Aucun snippet — ajoutez un trigger et un texte.</p>';
        return;
      }
      snipListEl.innerHTML = `<table class="data"><thead><tr><th>Trigger</th><th>Texte</th><th style="width:48px;"></th></tr></thead><tbody>
        ${snips.map((it) => `<tr>
          <td><code>${esc(it.trigger || "")}</code></td>
          <td class="wrap" style="max-width:320px;" title="${esc(it.body || "")}">${esc(String(it.body || "").slice(0, 80))}${String(it.body || "").length > 80 ? "…" : ""}</td>
          <td><button type="button" class="btn ghost" data-del-snip="${esc(it.id || "")}" title="Supprimer">×</button></td>
        </tr>`).join("")}
      </tbody></table>`;
      snipListEl.querySelectorAll("[data-del-snip]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const api2 = apiNs("utilkit.clipboard");
          if (!api2?.delete_snippet) return;
          const ok = askConfirm
            ? await askConfirm("Supprimer ce snippet ?", "Confirmer")
            : window.confirm("Supprimer ce snippet ?");
          if (!ok) return;
          await api2.delete_snippet(btn.getAttribute("data-del-snip"));
          setStatus("Snip supprimé", "ok");
          await refreshSnippets();
        });
      });
    } catch (e) {
      setStatus(String(e), "error");
    }
  }

  async function tick() {
    const api = apiNs("utilkit.clipboard");
    if (!api) {
      setStatus("API indisponible", "error");
      return;
    }
    try {
      if (api.poll_clipboard) {
        const poll = await api.poll_clipboard();
        if (poll?.ok) {
          currentEl.textContent = poll.text || "—";
          if (poll.changed) setStatus("Nouveau texte détecté", "ok");
        }
      }
      const hist = await api.get_history();
      if (hist?.ok) {
        items = hist.items || [];
        renderHistory();
      }
    } catch (e) {
      setStatus(String(e), "error");
    }
  }

  body.querySelector("#cbRefresh").addEventListener("click", () => tick());
  filterEl.addEventListener("input", renderHistory);

  clearOnExitEl.addEventListener("change", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api?.set_app_settings) return;
    const res = await api.set_app_settings(!!clearOnExitEl.checked);
    if (res?.ok) {
      setStatus(clearOnExitEl.checked ? "Effacer à la sortie : oui" : "Effacer à la sortie : non", "ok");
    }
  });

  body.querySelector("#cbClear").addEventListener("click", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api) return;
    const ok = askConfirm
      ? await askConfirm("Effacer l'historique local (les épinglés sont conservés) ?", "Confirmer")
      : window.confirm("Effacer l'historique local (les épinglés sont conservés) ?");
    if (!ok) return;
    const res = await api.clear_history();
    if (res?.ok) {
      const hist = await api.get_history();
      items = hist?.items || [];
      renderHistory();
      setStatus("Historique effacé", "ok");
    } else setStatus(res?.error || "Échec", "error");
  });

  body.querySelector("#cbCopyBtn").addEventListener("click", async () => {
    const api = apiNs("utilkit.clipboard");
    const t = body.querySelector("#cbText").value.trim();
    if (!t || !api) return;
    const res = await api.copy_text(t);
    if (res?.ok) {
      body.querySelector("#cbText").value = "";
      currentEl.textContent = t;
      setStatus("Copié !", "ok");
      await tick();
    } else setStatus(res?.error || "Échec copie", "error");
  });

  liveEl.addEventListener("change", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api?.set_live_expand) {
      setStatus("API indisponible", "error");
      return;
    }
    await api.set_live_expand(!!liveEl.checked);
    setStatus(liveEl.checked ? "Expansion live activée" : "Expansion live désactivée", "ok");
  });

  body.querySelector("#cbSnipSave").addEventListener("click", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api?.save_snippet) {
      setStatus("API indisponible", "error");
      return;
    }
    const trigger = body.querySelector("#cbSnipTrigger").value.trim();
    const snipBody = body.querySelector("#cbSnipBody").value;
    const r = await api.save_snippet(trigger, snipBody);
    if (r?.ok) {
      body.querySelector("#cbSnipTrigger").value = "";
      body.querySelector("#cbSnipBody").value = "";
      setStatus("Snip enregistré", "ok");
      await refreshSnippets();
    } else setStatus(r?.error || "Échec enregistrement snip", "error");
  });

  const api = apiNs("utilkit.clipboard");
  if (api?.get_app_settings) {
    try {
      const s = await api.get_app_settings();
      if (s?.ok) clearOnExitEl.checked = !!s.clearOnExit;
    } catch (_) {}
  }
  if (api?.get_live_expand) {
    try {
      const le = await api.get_live_expand();
      if (le?.ok) liveEl.checked = !!le.enabled;
    } catch (_) {}
  }

  await tick();
  await refreshSnippets();
  _cbPollTimer = setInterval(tick, 1500);
}

async function renderPassGen(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <select id="pgMode">
          <option value="password">Mot de passe</option>
          <option value="passphrase">Phrase de passe</option>
          <option value="pin">PIN</option>
          <option value="hex">Hex</option>
          <option value="pronounceable">Prononçable</option>
        </select>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Longueur <input id="pgLen" type="number" min="4" max="128" value="20" style="width:62px;"/></label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Nb <input id="pgCount" type="number" min="1" max="20" value="3" style="width:48px;"/></label>
        <button class="btn accent" id="pgGen">⚡ Générer</button>
      </div>
      <div id="pgOpts" style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px;font-size:0.84rem;">
        <label><input type="checkbox" id="pgLower" checked/> a–z</label>
        <label><input type="checkbox" id="pgUpper" checked/> A–Z</label>
        <label><input type="checkbox" id="pgDigits" checked/> 0–9</label>
        <label><input type="checkbox" id="pgSymb" checked/> Symboles</label>
        <label><input type="checkbox" id="pgAmbi" checked/> Exclure ambigus</label>
      </div>
      <div id="pgResults" style="display:flex;flex-direction:column;gap:6px;min-height:32px;"></div>
    </div>
    <div class="panel">
      <div class="toolbar-row" style="margin-bottom:6px;">
        <input id="pgAnalyze" type="text" placeholder="Analyser un mot de passe…" style="flex:1;"/>
        <button class="btn" id="pgAnalyzeBtn">Analyser</button>
      </div>
      <div id="pgAnalyzeResult" class="meta"></div>
    </div>`;

  const modeEl = body.querySelector("#pgMode");
  const optsEl = body.querySelector("#pgOpts");

  // Show charset options only for password mode
  function updateOptsVisibility() {
    optsEl.style.display = modeEl.value === "password" ? "" : "none";
  }
  modeEl.addEventListener("change", updateOptsVisibility);

  const STRENGTH_FR = { weak: "Faible", fair: "Moyen", strong: "Fort", very_strong: "Très fort", ludicrous: "Extrême" };
  const STRENGTH_COLOR = { weak: "var(--err,#e03545)", fair: "var(--warn,#f5a623)", strong: "var(--ok,#3dd68c)", very_strong: "var(--ok,#3dd68c)", ludicrous: "var(--ok,#3dd68c)" };

  body.querySelector("#pgGen").addEventListener("click", async () => {
    const api = apiNs("utilkit.passgen");
    if (!api) { setStatus("API indisponible", "error"); return; }
    const mode = modeEl.value;
    const length = parseInt(body.querySelector("#pgLen").value) || 20;
    const count = parseInt(body.querySelector("#pgCount").value) || 3;
    // charset options only apply to password mode; other modes ignore them
    const lower = mode === "password" ? body.querySelector("#pgLower").checked : true;
    const upper = mode === "password" ? body.querySelector("#pgUpper").checked : true;
    const digits = mode === "password" ? body.querySelector("#pgDigits").checked : true;
    const symbols = mode === "password" ? body.querySelector("#pgSymb").checked : false;
    const excludeAmbiguous = body.querySelector("#pgAmbi").checked;
    if (mode === "password" && !lower && !upper && !digits && !symbols) {
      setStatus("Sélectionnez au moins un jeu de caractères", "error"); return;
    }
    setStatus("…");
    try {
      const res = await api.generate(mode, length, count, lower, upper, digits, symbols, excludeAmbiguous, true);
      if (!res?.ok) { setStatus("Erreur: " + (res?.error || "?"), "error"); return; }
      const items = res?.items || (res?.password ? [res] : []);
      const container = body.querySelector("#pgResults");
      container.innerHTML = items.map(it => {
        const s = it.strength || "";
        const sLabel = STRENGTH_FR[s] || s;
        const sColor = STRENGTH_COLOR[s] || "var(--muted)";
        return `
          <div style="display:flex;align-items:center;gap:8px;background:var(--bg0);border-radius:8px;border:1px solid var(--border);padding:6px 10px;">
            <code style="flex:1;font-family:var(--mono,monospace);font-size:0.88rem;word-break:break-all;">${esc(it.password||"")}</code>
            <span class="meta" style="white-space:nowrap;color:${sColor};">${esc(sLabel)}${it.entropyBits ? ` (${it.entropyBits}b)` : ""}</span>
            <button class="action-btn" data-pw="${esc(it.password||"")}">📋</button>
          </div>`;
      }).join("");
      container.querySelectorAll("[data-pw]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const a = apiNs("utilkit.passgen");
          if (a) await a.copy_text(btn.getAttribute("data-pw"));
          setStatus("Copié !", "ok"); setTimeout(() => setStatus(""), 1500);
        });
      });
      setStatus("");
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#pgAnalyzeBtn").addEventListener("click", async () => {
    const api = apiNs("utilkit.passgen");
    const text = body.querySelector("#pgAnalyze").value;
    if (!api || !text) return;
    try {
      const res = await api.analyze(text);
      const s = res?.strength || "";
      const sLabel = STRENGTH_FR[s] || s;
      body.querySelector("#pgAnalyzeResult").textContent =
        res?.ok ? `Force : ${sLabel} · ${res.entropyBits}b · longueur ${res.length} · charset ~${res.charsetSize}` : (res?.error || "?");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderHotkeyList(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <input id="hkSearch" type="search" placeholder="Filtrer…" style="flex:1;max-width:260px;"/>
        <button class="btn ghost" id="hkRefresh" style="margin-left:auto;">🔄</button>
      </div>
      <div class="table-wrap" id="hkTable"></div>
    </div>`;

  let allRows = [];

  async function load() {
    const api = apiNs("utilkit.hotkeylist");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("…");
    try {
      const res = await api.list_hotkeys();
      allRows = res?.hotkeys || [];
      render(body.querySelector("#hkSearch").value);
      setStatus(res?.ok ? "" : (res?.error || "Erreur"), res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  }

  function render(filter) {
    const q = (filter || "").toLowerCase();
    const rows = q ? allRows.filter(r => (r.combo+r.action+r.actionFr).toLowerCase().includes(q)) : allRows;
    const tableEl = body.querySelector("#hkTable");
    if (!rows.length) { tableEl.innerHTML = '<p class="empty-state">Aucun raccourci</p>'; return; }
    tableEl.innerHTML = `<table class="data"><thead><tr><th>Raccourci</th><th>Action</th><th>Source</th></tr></thead><tbody>
      ${rows.map(r => `<tr>
        <td><code style="font-family:var(--mono,monospace);font-size:0.8rem;">${esc(r.combo||"")}</code></td>
        <td>${esc(r.actionFr || r.action || "")}</td>
        <td class="meta">${esc(r.source||"")}</td>
      </tr>`).join("")}
    </tbody></table>`;
  }

  body.querySelector("#hkSearch").addEventListener("input", (e) => render(e.target.value));
  body.querySelector("#hkRefresh").addEventListener("click", load);
  await load();
}

async function renderFocusBlock(body, setStatus) {
  body.innerHTML = `
    <div class="card-grid" style="margin-bottom:10px;" id="fbCards">
      <div class="card hub-skel" style="height:80px;"></div>
      <div class="card hub-skel" style="height:80px;"></div>
    </div>
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">Configuration</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Travail (min) <input id="fbWork" type="number" min="1" max="180" value="25" style="width:62px;"/></label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">Pause (min) <input id="fbBreak" type="number" min="1" max="60" value="5" style="width:62px;"/></label>
        <button class="btn accent" id="fbSaveCfg">Enregistrer</button>
      </div>
      <div style="font-size:0.82rem;margin-bottom:6px;color:var(--muted);">Domaines bloqués (1 par ligne)</div>
      <textarea id="fbDomains" style="width:100%;height:80px;resize:vertical;background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text);font:inherit;font-size:0.82rem;font-family:var(--mono,monospace);" placeholder="exemple.com&#10;facebook.com&#10;youtube.com"></textarea>
    </div>
    <div class="toolbar-row">
      <button class="btn accent" id="fbEnable">▶ Activer le blocage</button>
      <button class="btn danger" id="fbDisable">■ Désactiver le blocage</button>
    </div>`;

  async function loadStatus() {
    const api = apiNs("utilkit.focusblock");
    if (!api) return;
    try {
      const res = await api.status();
      const cfg = await api.get_config();
      const isBlocked = res?.blocked;
      body.querySelector("#fbCards").innerHTML = `
        <div class="card">
          <span class="label">Statut</span>
          <span class="value" style="color:${isBlocked ? "var(--ok,#3dd68c)" : "var(--muted)"}">${isBlocked ? "🔒 Actif" : "⬜ Inactif"}</span>
        </div>
        <div class="card">
          <span class="label">Domaines</span>
          <span class="value">${esc(String(res?.domainCount ?? "—"))}</span>
        </div>`;
      if (cfg?.ok && cfg.config) {
        const c = cfg.config;
        body.querySelector("#fbWork").value = c.workMin ?? 25;
        body.querySelector("#fbBreak").value = c.breakMin ?? 5;
        body.querySelector("#fbDomains").value = (c.domains || []).join("\n");
      }
    } catch (_) {}
  }

  async function guardedAction(action, fn) {
    const api = apiNs("utilkit.focusblock");
    if (!api) { setStatus("API indisponible", "error"); return; }
    const prep = await api.prepare_action(action, {});
    if (!prep?.ok || !prep.token) { setStatus("Confirmation refusée", "error"); return; }
    setStatus("…");
    try {
      const res = await fn(prep.token);
      setStatus(res?.ok ? "OK" : ("Erreur: " + (res?.error||"?")), res?.ok ? "ok" : "error");
      await loadStatus();
    } catch (e) { setStatus(String(e), "error"); }
  }

  body.querySelector("#fbSaveCfg").addEventListener("click", async () => {
    const api = apiNs("utilkit.focusblock");
    if (!api) return;
    const domains = body.querySelector("#fbDomains").value.split("\n").map(s => s.trim()).filter(Boolean);
    const workMin = parseInt(body.querySelector("#fbWork").value, 10) || 25;
    const breakMin = parseInt(body.querySelector("#fbBreak").value, 10) || 5;
    const payload = { workMin, breakMin, domains };
    const prep = await api.prepare_action("set_config", payload);
    if (!prep?.ok || !prep.token) { setStatus("Confirmation refusée", "error"); return; }
    setStatus("…");
    try {
      const res = await api.set_config(workMin, breakMin, domains, prep.token);
      setStatus(res?.ok ? "Configuration enregistrée" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
      setTimeout(() => setStatus(""), 2500);
      await loadStatus();
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#fbEnable").addEventListener("click", () =>
    guardedAction("enable_block", (token) => apiNs("utilkit.focusblock").enable_block(token)));
  body.querySelector("#fbDisable").addEventListener("click", () =>
    guardedAction("disable_block", (token) => apiNs("utilkit.focusblock").disable_block(token)));

  await loadStatus();
}

async function renderLinkKit(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="margin-bottom:8px;">
        <button class="btn accent" id="lkScan">🔍 Scanner les raccourcis brisés</button>
        <span id="lkCount" class="meta" style="margin-left:10px;"></span>
      </div>
      <div class="table-wrap" id="lkTable" style="max-height:180px;overflow:auto;"></div>
    </div>
    <div class="panel">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">Créer un raccourci .lnk</div>
      <div style="display:grid;gap:6px;">
        <input id="lkTarget" type="text" placeholder="Cible (chemin exe/dossier)"/>
        <input id="lkDest" type="text" placeholder="Chemin de destination (.lnk)"/>
        <input id="lkArgs" type="text" placeholder="Arguments (optionnel)"/>
        <button class="btn accent" id="lkCreate">Créer le raccourci</button>
      </div>
    </div>`;

  const tableEl = body.querySelector("#lkTable");
  let brokenList = [];

  body.querySelector("#lkScan").addEventListener("click", async () => {
    const api = apiNs("utilkit.linkkit");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("Scan en cours…");
    try {
      const res = await api.scan_broken();
      brokenList = res?.broken || res?.shortcuts || [];
      const count = brokenList.length;
      body.querySelector("#lkCount").textContent = `${count} brisé(s)`;
      if (!count) { tableEl.innerHTML = '<p class="empty-state">Aucun raccourci brisé</p>'; setStatus("Propre ✓", "ok"); return; }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>Raccourci</th><th>Cible manquante</th><th></th></tr></thead><tbody>
        ${brokenList.map(s => `<tr>
          <td class="wrap">${esc((s.name||s.path||"").slice(0,60))}</td>
          <td class="meta wrap">${esc((s.target||s.targetPath||"").slice(0,60))}</td>
          <td><button class="action-btn danger" data-path="${esc(s.path||s.lnk||"")}">🗑 Supprimer</button></td>
        </tr>`).join("")}
      </tbody></table>`;
      tableEl.querySelectorAll("[data-path]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const a = apiNs("utilkit.linkkit");
          if (!a) return;
          const p = btn.getAttribute("data-path");
          if (!window.confirm(`Supprimer le raccourci :\n${p} ?`)) return;
          setStatus("Suppression…");
          const prep = await a.prepare_action("delete_shortcut", { path: p });
          if (!prep?.ok || !prep.token) {
            setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
            return;
          }
          const r = await a.delete_shortcut(p, prep.token);
          setStatus(r?.ok ? "Supprimé" : ("Erreur: "+(r?.error||"?")), r?.ok ? "ok" : "error");
          btn.closest("tr").remove();
        });
      });
      setStatus("");
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#lkCreate").addEventListener("click", async () => {
    const api = apiNs("utilkit.linkkit");
    if (!api) return;
    const target = body.querySelector("#lkTarget").value.trim();
    const dest = body.querySelector("#lkDest").value.trim();
    const args = body.querySelector("#lkArgs").value.trim();
    if (!target || !dest) { setStatus("Cible et destination requis", "error"); return; }
    if (!window.confirm(`Créer le raccourci ?\n${dest}`)) return;
    setStatus("Création…");
    try {
      const payload = { link_path: dest, target, arguments: args, workdir: "" };
      const prep = await api.prepare_action("create_lnk", payload);
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = await api.create_lnk(dest, target, args, "", prep.token);
      setStatus(res?.ok ? "Raccourci créé ✓" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
      if (res?.ok) { body.querySelector("#lkTarget").value = ""; body.querySelector("#lkDest").value = ""; }
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderTradX(body, setStatus) {
  body.innerHTML = `
    <div class="panel">
      <div class="toolbar-row" style="margin-bottom:8px;">
        <select id="txSrc" style="width:120px;"><option value="auto">Auto</option></select>
        <span style="color:var(--muted);">→</span>
        <select id="txDst" style="width:120px;"><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option><option value="de">Deutsch</option></select>
        <button class="btn accent" id="txTranslate" style="margin-left:auto;">Traduire</button>
      </div>
      <textarea id="txInput" style="width:100%;height:80px;resize:vertical;background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text);font:inherit;font-size:0.85rem;" placeholder="Texte à traduire…"></textarea>
      <div style="margin-top:10px;font-size:0.72rem;color:var(--muted);margin-bottom:4px;">Résultat</div>
      <div id="txResult" style="background:var(--bg0);border:1px solid var(--border);border-radius:8px;padding:10px;min-height:60px;font-size:0.88rem;white-space:pre-wrap;"></div>
      <div class="toolbar-row" style="margin-top:6px;">
        <button class="btn ghost" id="txCopy">📋 Copier le résultat</button>
      </div>
    </div>`;

  const srcEl = body.querySelector("#txSrc");
  const dstEl = body.querySelector("#txDst");
  const inputEl = body.querySelector("#txInput");
  const resultEl = body.querySelector("#txResult");

  async function loadLangs() {
    const api = apiNs("utilkit.tradx");
    if (!api) return;
    try {
      const res = await api.list_languages();
      const langs = res?.languages || res?.all || [];
      if (langs.length) {
        const opts = langs.map(l => `<option value="${esc(l.code||l.id||l)}">${esc(l.name||l.label||l)}</option>`).join("");
        srcEl.innerHTML = '<option value="auto">Auto</option>' + opts;
        dstEl.innerHTML = opts;
        dstEl.value = "fr";
      }
    } catch (_) {}
  }

  body.querySelector("#txTranslate").addEventListener("click", async () => {
    const api = apiNs("utilkit.tradx");
    if (!api) { setStatus("API indisponible", "error"); return; }
    const text = inputEl.value.trim();
    if (!text) return;
    setStatus("Traduction…");
    try {
      const res = await api.translate_text(text, srcEl.value, dstEl.value);
      // API returns { ok, text, source, target, engine } — also handle legacy keys
      resultEl.textContent = res?.ok ? (res.text || res.result || res.translated || "") : ("Erreur: " + (res?.error||"?"));
      setStatus(res?.ok ? "" : "Erreur", res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#txCopy").addEventListener("click", () => {
    const t = resultEl.textContent;
    if (t) navigator.clipboard?.writeText(t).catch(() => {});
    setStatus("Copié", "ok"); setTimeout(() => setStatus(""), 1500);
  });

  await loadLangs();
}

async function renderPdfKit(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">Fusionner des PDFs</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="pdfPickFiles">📂 Sélectionner PDFs</button>
        <span id="pdfFileCount" class="meta">0 fichier(s)</span>
        <button class="btn" id="pdfPickSave" style="margin-left:auto;">💾 Destination…</button>
        <button class="btn accent" id="pdfMerge">⚡ Fusionner</button>
      </div>
      <div id="pdfFileList" class="meta" style="margin-top:6px;font-family:var(--mono,monospace);white-space:pre-wrap;max-height:80px;overflow:auto;"></div>
    </div>
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">Diviser / Compresser un PDF</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="pdfPickSrc">📄 Choisir PDF</button>
        <span id="pdfSrcName" class="meta">—</span>
        <button class="btn" id="pdfPickDest">📁 Dossier sortie</button>
        <span id="pdfDestName" class="meta">—</span>
        <button class="btn accent" id="pdfSplit">✂ Diviser</button>
        <button class="btn" id="pdfCompress">🗜 Compresser</button>
      </div>
    </div>`;

  let selectedPaths = [];
  let savePath = "";
  let srcPath = "";
  let destFolder = "";

  body.querySelector("#pdfPickFiles").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api) return;
    const r = await api.pick_files();
    if (r?.ok && r.paths?.length) {
      selectedPaths = r.paths;
      body.querySelector("#pdfFileCount").textContent = `${selectedPaths.length} fichier(s)`;
      body.querySelector("#pdfFileList").textContent = selectedPaths.map(p => p.split(/[/\\]/).pop()).join("\n");
    }
  });
  body.querySelector("#pdfPickSave").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api) return;
    const r = await api.pick_save("merged.pdf");
    if (r?.ok && r.path) { savePath = r.path; }
  });
  body.querySelector("#pdfMerge").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api || !selectedPaths.length || !savePath) { setStatus("Sélectionnez les PDFs et la destination", "error"); return; }
    setStatus("Fusion…");
    try {
      const res = await api.merge_pdfs(selectedPaths, savePath);
      setStatus(res?.ok ? `Fusionné → ${(savePath).split(/[/\\]/).pop()}` : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
  body.querySelector("#pdfPickSrc").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api) return;
    const r = await api.pick_files();
    if (r?.ok && r.paths?.[0]) { srcPath = r.paths[0]; body.querySelector("#pdfSrcName").textContent = srcPath.split(/[/\\]/).pop(); }
  });
  body.querySelector("#pdfPickDest").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api) return;
    const r = await api.pick_folder();
    if (r?.ok && r.path) { destFolder = r.path; body.querySelector("#pdfDestName").textContent = destFolder.split(/[/\\]/).pop(); }
  });
  body.querySelector("#pdfSplit").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api || !srcPath || !destFolder) { setStatus("Choisissez PDF source et dossier", "error"); return; }
    setStatus("Division…");
    try {
      const res = await api.split_pdf(srcPath, destFolder);
      setStatus(res?.ok ? `${res.count} page(s) extraite(s)` : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
  body.querySelector("#pdfCompress").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api || !srcPath || !destFolder) { setStatus("Choisissez PDF source et dossier", "error"); return; }
    const outPath = destFolder + "\\" + srcPath.split(/[/\\]/).pop().replace(/\.pdf$/i, "_compressed.pdf");
    setStatus("Compression…");
    try {
      const res = await api.compress_pdf(srcPath, outPath);
      if (res?.ok) {
        const ratio = res.srcSize && res.dstSize ? Math.round((1 - res.dstSize/res.srcSize)*100) : 0;
        setStatus(`Compressé (${ratio}% de gain)`, "ok");
      } else setStatus("Erreur: "+(res?.error||"?"), "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderZipTools(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">Créer une archive</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="ztPickFolder">📁 Dossier source</button>
        <span id="ztFolderName" class="meta">—</span>
        <button class="btn" id="ztPickSave" style="margin-left:auto;">💾 Destination…</button>
        <span id="ztArchiveName" class="meta">—</span>
        <button class="btn accent" id="ztCreate">🗜 Créer</button>
      </div>
      <div id="zt7zInfo" class="meta" style="margin-top:6px;"></div>
    </div>
    <div class="panel">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">Extraire une archive</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="ztPickArchive">📦 Choisir archive</button>
        <span id="ztExtArchiveName" class="meta">—</span>
        <button class="btn" id="ztPickExtDest" style="margin-left:auto;">📁 Dossier destination</button>
        <span id="ztExtDestName" class="meta">—</span>
        <button class="btn accent" id="ztExtract">📤 Extraire</button>
      </div>
    </div>`;

  let folderPath = "", archivePath = "", extArchivePath = "", extDestPath = "";

  async function check7z() {
    const api = apiNs("utilkit.ziptools");
    if (!api) return;
    const r = await api.seven_zip_available().catch(() => null);
    body.querySelector("#zt7zInfo").textContent = r?.available ? "" : "ℹ 7-Zip non trouvé — seul .zip est disponible sans lui";
  }

  body.querySelector("#ztPickFolder").addEventListener("click", async () => {
    const api = apiNs("utilkit.ziptools");
    if (!api) return;
    const r = await api.pick_folder();
    if (r?.ok && r.path) { folderPath = r.path; body.querySelector("#ztFolderName").textContent = folderPath.split(/[/\\]/).pop(); }
  });
  body.querySelector("#ztPickSave").addEventListener("click", async () => {
    const api = apiNs("utilkit.ziptools");
    if (!api) return;
    const r = await api.pick_save_archive("archive.zip");
    if (r?.ok && r.path) { archivePath = r.path; body.querySelector("#ztArchiveName").textContent = archivePath.split(/[/\\]/).pop(); }
  });
  body.querySelector("#ztCreate").addEventListener("click", async () => {
    const api = apiNs("utilkit.ziptools");
    if (!api || !folderPath || !archivePath) { setStatus("Sélectionnez dossier et destination", "error"); return; }
    if (!window.confirm(`Créer l'archive ?\n${archivePath}`)) return;
    setStatus("Création…");
    try {
      const prep = await api.prepare_action("create_archive", {
        archive_path: archivePath,
        folder_path: folderPath,
      });
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = await api.create_archive(archivePath, folderPath, prep.token);
      setStatus(res?.ok ? `Archive créée (${res.bytes ? Math.round(res.bytes/1024)+"KB" : ""})` : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
  body.querySelector("#ztPickArchive").addEventListener("click", async () => {
    const api = apiNs("utilkit.ziptools");
    if (!api) return;
    const r = await api.pick_file("extract");
    if (r?.ok && r.path) { extArchivePath = r.path; body.querySelector("#ztExtArchiveName").textContent = extArchivePath.split(/[/\\]/).pop(); }
  });
  body.querySelector("#ztPickExtDest").addEventListener("click", async () => {
    const api = apiNs("utilkit.ziptools");
    if (!api) return;
    const r = await api.pick_folder();
    if (r?.ok && r.path) { extDestPath = r.path; body.querySelector("#ztExtDestName").textContent = extDestPath.split(/[/\\]/).pop(); }
  });
  body.querySelector("#ztExtract").addEventListener("click", async () => {
    const api = apiNs("utilkit.ziptools");
    if (!api || !extArchivePath || !extDestPath) { setStatus("Sélectionnez archive et dossier de destination", "error"); return; }
    if (!window.confirm(`Extraire l'archive vers ?\n${extDestPath}`)) return;
    setStatus("Extraction…");
    try {
      const prep = await api.prepare_action("extract_archive", {
        archive_path: extArchivePath,
        dest_folder: extDestPath,
      });
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = await api.extract_archive(extArchivePath, extDestPath, prep.token);
      setStatus(res?.ok ? `Extrait vers ${extDestPath.split(/[/\\]/).pop()}` : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  await check7z();
}

async function renderRenamer(body, setStatus) {
  const MODES = [
    {
      id: "batch",
      label: "Lot entier",
      hint: "Renomme TOUS les fichiers du dossier : Nom_001, Nom_002… (extension conservée). Aucun texte à chercher.",
    },
    {
      id: "prefix_suffix",
      label: "Préfixe / Suffixe",
      hint: "Ajoute un préfixe et/ou un suffixe à tous les fichiers (extension conservée).",
    },
    {
      id: "replace",
      label: "Remplacer",
      hint: "Remplace un texte au milieu du nom (uniquement les fichiers qui contiennent le motif).",
    },
    { id: "regex", label: "Regex", hint: "Substitution regex Python (re.sub) sur le nom complet." },
    { id: "date_prefix", label: "Préfixe date", hint: "Préfixe YYYY-MM-DD_ selon la date de modification (tout le lot)." },
    { id: "numbering", label: "Modèle {n}", hint: "Modèle libre avec {n} ou {n:03d} pour tout le lot." },
  ];

  body.innerHTML = `
    <div class="panel hub-inhub-scroll" style="margin-bottom:8px;">
      <p class="meta" style="margin:0 0 10px">Renommage par lot — tous les fichiers du dossier, ou remplacement ciblé</p>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <button type="button" class="btn" id="rnPickFolder">Dossier</button>
        <span id="rnFolderName" class="meta">—</span>
        <button type="button" class="btn accent" id="rnPreview" style="margin-left:auto">Aperçu</button>
        <button type="button" class="btn danger" id="rnApply" disabled>Renommer</button>
        <button type="button" class="btn" id="rnUndo" title="Annuler le dernier lot">Annuler lot</button>
      </div>
      <div class="toolbar-row" id="rnModeBar" style="flex-wrap:wrap;gap:6px;margin-bottom:10px;" role="tablist" aria-label="Mode Renamer">
        ${MODES.map(
          (m, i) =>
            `<button type="button" class="btn rn-mode-btn${i === 0 ? " accent" : ""}" data-mode="${m.id}" aria-pressed="${i === 0 ? "true" : "false"}">${esc(
              m.label
            )}</button>`
        ).join("")}
      </div>
      <div id="rnOptions" class="toolbar-row" style="flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:6px;"></div>
      <p class="meta" id="rnHint" style="margin:0 0 10px"></p>
      <div class="table-wrap" id="rnPreviewTable" style="max-height:min(420px,50vh);overflow:auto;"></div>
    </div>`;

  let folderPath = "";
  let previewItems = [];
  let mode = "batch";

  const optionsEl = body.querySelector("#rnOptions");
  const hintEl = body.querySelector("#rnHint");
  const modeBar = body.querySelector("#rnModeBar");

  function setMode(next) {
    mode = next;
    modeBar.querySelectorAll(".rn-mode-btn").forEach((btn) => {
      const on = btn.getAttribute("data-mode") === mode;
      btn.classList.toggle("accent", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const meta = MODES.find((m) => m.id === mode) || MODES[0];
    hintEl.textContent = meta.hint;
    if (mode === "batch") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:180px;flex:1.4">
          Nom du lot
          <input id="rnBatchBase" type="text" placeholder="ex. x3D ou Vacances" autocomplete="off" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;width:88px">
          Chiffres
          <input id="rnBatchPad" type="number" min="1" max="6" value="3" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;width:88px">
          Début
          <input id="rnBatchStart" type="number" min="0" max="999999" value="1" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;width:72px">
          Séparateur
          <input id="rnBatchSep" type="text" value="_" maxlength="8" />
        </label>`;
    } else if (mode === "prefix_suffix") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:140px;flex:1">
          Préfixe
          <input id="rnPrefix" type="text" placeholder="ex. NEW_" autocomplete="off" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:140px;flex:1">
          Suffixe
          <input id="rnSuffix" type="text" placeholder="ex. _v2" autocomplete="off" />
        </label>`;
    } else if (mode === "replace" || mode === "regex") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:160px;flex:1.2">
          ${mode === "regex" ? "Motif regex" : "Chercher (texte au milieu)"}
          <input id="rnPattern" type="text" placeholder="${
            mode === "regex" ? "ex. Capture.*" : "ex. Capture d'écran"
          }" autocomplete="off" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:160px;flex:1">
          Remplacer par
          <input id="rnReplace" type="text" placeholder="ex. Shot" autocomplete="off" />
        </label>`;
    } else if (mode === "numbering") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:220px;flex:1">
          Modèle
          <input id="rnTemplate" type="text" placeholder="photo_{n:03d}" autocomplete="off" />
        </label>`;
    } else {
      optionsEl.innerHTML = `<span class="meta">Aucun paramètre — aperçu pour voir le préfixe date sur tout le lot.</span>`;
    }
  }

  modeBar.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".rn-mode-btn");
    if (!btn) return;
    setMode(btn.getAttribute("data-mode") || "batch");
    body.querySelector("#rnApply").disabled = true;
    previewItems = [];
    body.querySelector("#rnPreviewTable").innerHTML = "";
  });
  setMode("batch");

  function getOptions() {
    if (mode === "batch") {
      const base = (body.querySelector("#rnBatchBase")?.value || "").trim() || "file";
      const pad = Math.max(1, Math.min(6, Number(body.querySelector("#rnBatchPad")?.value) || 3));
      const start = Math.max(0, Number(body.querySelector("#rnBatchStart")?.value) || 1);
      let sep = body.querySelector("#rnBatchSep")?.value;
      if (sep == null) sep = "_";
      // Backend numbering uses 1-based index in file order; shift via start offset in template by
      // sending mode numbering + pattern; start≠1 handled by injecting {n} with offset in preview API call below.
      return {
        mode: "numbering",
        uiMode: "batch",
        prefix: "",
        suffix: "",
        pattern: `${base}${sep}{n:0${pad}d}`,
        replacement: "",
        batchStart: start,
        batchPad: pad,
      };
    }
    return {
      mode,
      uiMode: mode,
      prefix: body.querySelector("#rnPrefix")?.value || "",
      suffix: body.querySelector("#rnSuffix")?.value || "",
      pattern: body.querySelector("#rnPattern")?.value || body.querySelector("#rnTemplate")?.value || "",
      replacement: body.querySelector("#rnReplace")?.value || "",
      batchStart: 1,
    };
  }

  function highlightDiff(oldName, newName) {
    if (!oldName || !newName || oldName === newName) return esc(newName || "");
    // Simple: mark longest common prefix/suffix, color the middle change
    let i = 0;
    while (i < oldName.length && i < newName.length && oldName[i] === newName[i]) i++;
    let j = 0;
    while (
      j < oldName.length - i &&
      j < newName.length - i &&
      oldName[oldName.length - 1 - j] === newName[newName.length - 1 - j]
    ) {
      j++;
    }
    const head = esc(newName.slice(0, i));
    const mid = esc(newName.slice(i, newName.length - j));
    const tail = esc(newName.slice(newName.length - j));
    return `${head}<mark style="background:transparent;color:var(--ok,#3dd68c);font-weight:650">${mid}</mark>${tail}`;
  }

  body.querySelector("#rnPickFolder").addEventListener("click", async () => {
    const api = apiNs("utilkit.renamer");
    if (!api?.pick_folder) {
      setStatus("API utilkit.renamer indisponible", "error");
      return;
    }
    const r = await api.pick_folder();
    if (r?.ok && r.path) {
      folderPath = r.path;
      body.querySelector("#rnFolderName").textContent = folderPath.split(/[/\\]/).pop();
      setStatus("Dossier : " + folderPath, "ok");
    } else if (r && r.ok === false) {
      setStatus(r.error || "Sélection annulée", "error");
    }
  });

  body.querySelector("#rnPreview").addEventListener("click", async () => {
    const api = apiNs("utilkit.renamer");
    if (!api?.preview_rename) {
      setStatus("API preview_rename indisponible", "error");
      return;
    }
    if (!folderPath) {
      setStatus("Choisissez un dossier", "error");
      return;
    }
    const opts = getOptions();
    if (opts.uiMode === "batch" && !(body.querySelector("#rnBatchBase")?.value || "").trim()) {
      setStatus("Indiquez le nom du lot (ex. x3D)", "error");
      return;
    }
    if ((opts.mode === "replace" || opts.mode === "regex") && !opts.pattern.trim()) {
      setStatus("Mode Remplacer : indiquez le texte à chercher — ou utilisez « Lot entier » pour tout le dossier", "error");
      return;
    }
    setStatus("Aperçu…");
    try {
      const res = await api.preview_rename(
        folderPath,
        opts.mode,
        opts.pattern,
        opts.replacement,
        opts.prefix,
        opts.suffix,
        opts.batchStart || 1
      );
      if (res && res.ok === false) {
        setStatus(res.error || "Échec aperçu", "error");
        return;
      }
      previewItems = res?.ops || res?.items || res?.renames || [];
      const applicable = res?.applicable ?? previewItems.filter((r) => r.changed && !r.skip).length;
      const tableEl = body.querySelector("#rnPreviewTable");
      if (!previewItems.length) {
        tableEl.innerHTML = '<p class="empty-state">Aucun fichier trouvé dans ce dossier</p>';
        setStatus("Dossier vide", "error");
        return;
      }
      if (applicable === 0) {
        tableEl.innerHTML =
          opts.uiMode === "batch"
            ? '<p class="empty-state">Aucun renommage applicable (noms déjà identiques ou collisions).</p>'
            : '<p class="empty-state">Aucun fichier à renommer — le motif n’apparaît peut‑être pas dans les noms. Pour tout le dossier, utilisez « Lot entier ».</p>';
        body.querySelector("#rnApply").disabled = true;
        setStatus(
          opts.uiMode === "batch" ? "Aucun changement" : "Aucun changement (vérifiez « Chercher » ou passez en Lot entier)",
          "error"
        );
        return;
      }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>Avant</th><th style="width:20px;text-align:center;"></th><th>Après</th><th>Note</th></tr></thead><tbody>
        ${previewItems
          .slice(0, 80)
          .map((r) => {
            const skip = r.skip || !r.changed;
            const oldN = r.oldName || (r.src || "").split(/[/\\]/).pop() || "";
            const newN = r.newName || (r.dst || "").split(/[/\\]/).pop() || "";
            return `<tr style="${skip ? "opacity:0.45;" : ""}">
            <td class="meta wrap">${esc(oldN)}</td>
            <td style="color:var(--muted);text-align:center;">→</td>
            <td class="meta wrap">${skip ? esc(newN) : highlightDiff(oldN, newN)}</td>
            <td class="meta">${esc(r.reason || "")}</td>
          </tr>`;
          })
          .join("")}
      </tbody></table>`;
      body.querySelector("#rnApply").disabled = applicable === 0;
      setStatus(
        `${applicable} fichier(s) à renommer${
          previewItems.length > applicable ? ` (${previewItems.length - applicable} inchangé(s))` : ""
        } · mode ${opts.mode}`,
        "ok"
      );
    } catch (e) {
      setStatus(String(e.message || e), "error");
    }
  });

  body.querySelector("#rnApply").addEventListener("click", async () => {
    const api = apiNs("utilkit.renamer");
    if (!api?.apply_rename || !previewItems.length) return;
    const toRename = previewItems.filter((r) => r.changed && !r.skip);
    if (!toRename.length) return;
    const ok = window.confirm(
      `Renommer ${toRename.length} fichier(s) ?\nVous pourrez annuler le dernier lot via « Annuler lot ».`
    );
    if (!ok) return;
    setStatus("Renommage…");
    try {
      const prep = await api.prepare_action("apply_rename", {
        count: toRename.length,
        dry_run: false,
        ops: toRename.map((o) => ({ src: o.src || "", dst: o.dst || "" })).slice(0, 200),
      });
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = await api.apply_rename(toRename, false, prep.token);
      setStatus(
        res?.ok
          ? `${res.renamed || toRename.length} fichier(s) renommé(s)`
          : "Erreur: " + (res?.error || "?"),
        res?.ok ? "ok" : "error"
      );
      body.querySelector("#rnApply").disabled = true;
      if (res?.ok) {
        body.querySelector("#rnPreviewTable").innerHTML = "";
        previewItems = [];
      }
    } catch (e) {
      setStatus(String(e.message || e), "error");
    }
  });

  body.querySelector("#rnUndo").addEventListener("click", async () => {
    const api = apiNs("utilkit.renamer");
    if (!api?.undo_last_rename) {
      setStatus("Annulation non disponible", "error");
      return;
    }
    if (!window.confirm("Annuler le dernier lot de renommages ?")) return;
    try {
      const prep = await api.prepare_action("undo_last_rename", {});
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = await api.undo_last_rename(prep.token);
      setStatus(
        res?.ok ? `Annulé — ${res.count ?? res.restored ?? "?"} fichier(s)` : res?.error || "Échec",
        res?.ok ? "ok" : "error"
      );
    } catch (e) {
      setStatus(String(e.message || e), "error");
    }
  });
}

async function renderInboxSort(body, setStatus) {
  body.innerHTML = `
    <div class="card-grid" style="margin-bottom:10px;" id="ibCards">
      <div class="card hub-skel" style="height:72px;"></div>
      <div class="card hub-skel" style="height:72px;"></div>
    </div>
    <div class="panel" style="margin-bottom:8px;">
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;">
        <button class="btn" id="ibPickFolder">📁 Dossier inbox</button>
        <span id="ibFolderName" class="meta">—</span>
        <button class="btn accent" id="ibPreview" style="margin-left:auto;">👁 Aperçu</button>
        <button class="btn danger" id="ibSort" disabled>📂 Trier</button>
        <button class="btn ghost" id="ibUndo" disabled>↩ Annuler</button>
      </div>
    </div>
    <div class="panel flex-fill" style="min-height:80px;">
      <div class="table-wrap" id="ibTable"></div>
    </div>`;

  let folderPath = "";
  let previewItems = [];

  async function loadStatus() {
    const api = apiNs("utilkit.inboxsort");
    if (!api) return;
    try {
      const boot = await api.get_boot();
      const cfg = await api.get_config();
      const rules = (cfg?.config?.rules || []).length;
      const canUndo = boot?.canUndo;
      body.querySelector("#ibCards").innerHTML = `
        <div class="card"><span class="label">Règles configurées</span><span class="value">${esc(String(rules))}</span></div>
        <div class="card"><span class="label">Annulation dispo</span><span class="value">${canUndo ? "Oui" : "Non"}</span></div>`;
      body.querySelector("#ibUndo").disabled = !canUndo;
    } catch (_) {}
  }

  body.querySelector("#ibPickFolder").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    if (!api?.pick_folder) { setStatus("API indisponible", "error"); return; }
    const r = await api.pick_folder();
    if (r?.ok && r.path) { folderPath = r.path; body.querySelector("#ibFolderName").textContent = folderPath.split(/[/\\]/).pop(); }
  });

  body.querySelector("#ibPreview").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    if (!api?.preview_sort) { setStatus("API indisponible", "error"); return; }
    if (!folderPath) { setStatus("Choisissez un dossier inbox", "error"); return; }
    setStatus("Aperçu du tri…");
    try {
      const res = await api.preview_sort(folderPath);
      if (res && res.ok === false) {
        setStatus(res.error || "Échec aperçu", "error");
        return;
      }
      previewItems = res?.items || res?.moves || [];
      const skipped = res?.skipped || [];
      const tableEl = body.querySelector("#ibTable");
      if (!previewItems.length) {
        const skipN = skipped.length;
        tableEl.innerHTML = `<p class="empty-state">Aucun fichier à trier${
          skipN
            ? ` — ${skipN} fichier(s) ignoré(s) (aucune règle ne correspond : pdf/images/zip/vidéo…)`
            : " — dossier vide ou sans extensions gérées"
        }</p>
        <p class="meta" style="margin-top:8px">InboxSort déplace les fichiers selon 5 règles (Documents, Images, Archives, Installers &gt;14j, Vidéos). Ce n’est pas un renommage (voir Renamer).</p>`;
        body.querySelector("#ibSort").disabled = true;
        setStatus(skipN ? `${skipN} fichier(s) sans règle` : "Rien à déplacer", "error");
        return;
      }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>Fichier</th><th>→ Dossier</th><th>Règle</th></tr></thead><tbody>
        ${previewItems.slice(0,60).map(m => `<tr>
          <td class="meta wrap">${esc((m.src||m.name||"").split(/[/\\]/).pop())}</td>
          <td class="meta wrap" style="color:var(--ok,#3dd68c);">${esc(m.dest || m.dst || m.folder || "")}</td>
          <td class="meta">${esc(m.ruleName || m.rule || m.matched_rule || "")}</td>
        </tr>`).join("")}
      </tbody></table>`;
      body.querySelector("#ibSort").disabled = false;
      setStatus(
        `${previewItems.length} fichier(s) à déplacer${skipped.length ? ` · ${skipped.length} ignoré(s)` : ""}`,
        "ok"
      );
    } catch (e) { setStatus(String(e.message || e), "error"); }
  });

  body.querySelector("#ibSort").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    const apply = api?.sort_inbox || api?.apply_sort;
    if (!apply || !previewItems.length) return;
    if (!window.confirm(`Déplacer ${previewItems.length} fichier(s) ? Un snapshot d'annulation sera créé.`)) return;
    setStatus("Tri en cours…");
    try {
      const prep = await api.prepare_action("apply_sort", {
        count: previewItems.length,
        dry_run: false,
      });
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = api.sort_inbox
        ? await api.sort_inbox(folderPath, prep.token)
        : await api.apply_sort(previewItems, false, prep.token);
      const moved = res?.moved ?? res?.counts?.moved ?? previewItems.length;
      setStatus(res?.ok ? `${moved} fichier(s) triés` : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
      body.querySelector("#ibSort").disabled = true;
      body.querySelector("#ibTable").innerHTML = "";
      previewItems = [];
      await loadStatus();
    } catch (e) { setStatus(String(e.message || e), "error"); }
  });

  body.querySelector("#ibUndo").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    const undo = api?.undo_last_sort || api?.undo_last;
    if (!undo) return;
    if (!window.confirm("Annuler le dernier tri ?")) return;
    setStatus("Annulation…");
    try {
      const prep = await api.prepare_action("undo_last", {});
      if (!prep?.ok || !prep.token) {
        setStatus("Confirmation refusée: " + (prep?.error || "?"), "error");
        return;
      }
      const res = api.undo_last_sort
        ? await api.undo_last_sort(prep.token)
        : await api.undo_last(prep.token);
      setStatus(res?.ok ? "Tri annulé" : ("Erreur: "+(res?.error||"?")), res?.ok ? "ok" : "error");
      await loadStatus();
    } catch (e) { setStatus(String(e.message || e), "error"); }
  });

  await loadStatus();
}

async function renderShellKit(body, setStatus) {
  body.innerHTML = `
    <div class="card-grid" id="skCards" style="margin-bottom:10px;">
      <div class="card hub-skel" style="height:110px;"></div>
      <div class="card hub-skel" style="height:110px;"></div>
    </div>
    <p class="meta" style="margin:0 0 8px;">Ouvre Explorer / panneau shell — lecture seule, aucun mutator ConfirmGate.</p>
    <div class="toolbar-row">
      <button class="btn ghost" id="skRefresh">🔄 Actualiser</button>
    </div>`;

  async function load() {
    const api = apiNs("utilkit.shellkit");
    if (!api) { setStatus("API indisponible", "error"); return; }
    setStatus("…");
    const grid = body.querySelector("#skCards");
    grid.innerHTML = `
      <div class="card hub-skel" style="height:110px;"></div>
      <div class="card hub-skel" style="height:110px;"></div>`;
    try {
      const res = await api.list_tools();
      const tools = res?.tools || [];
      if (!tools.length) {
        grid.innerHTML = '<p class="empty-state">Aucun outil</p>';
        setStatus(res?.ok ? "" : (res?.error || "Erreur"), res?.ok ? "" : "error");
        return;
      }
      grid.innerHTML = tools.map((t) => `
        <div class="card" style="display:flex;flex-direction:column;gap:8px;min-height:110px;">
          <span class="label">${esc(t.label || t.id || "")}</span>
          <span class="meta" style="flex:1;">${esc(t.desc || "")}</span>
          <button type="button" class="btn accent" data-sk-open="${esc(t.id || "")}">Ouvrir</button>
        </div>`).join("");
      grid.querySelectorAll("[data-sk-open]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-sk-open") || "";
          setStatus("Ouverture…");
          try {
            const r = await api.open_tool(id);
            setStatus(
              r?.ok ? `Ouvert : ${id}` : (r?.error || "Échec"),
              r?.ok ? "ok" : "error"
            );
          } catch (e) { setStatus(String(e), "error"); }
        });
      });
      setStatus(res?.ok ? "" : (res?.error || "Erreur"), res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  }

  body.querySelector("#skRefresh").addEventListener("click", load);
  await load();
}

// ─── main mount ──────────────────────────────────────────────────────────────

export async function mount(root) {
  const { body, setStatus, setSegment, askConfirm } = mountModuleShell(root, {
    title: "UtilKit",
    subtitle: "TextLab · ClipBoard · PassGen · HotkeyList · FocusBlock · LinkKit · Trad-X · PdfKit · ZipTools · Renamer · InboxSort · ShellKit",
    segments: SEGMENTS,
    fill: false,
    onSegment: async (id, b) => {
      _stopClipBoardPoll();
      b.innerHTML = "";
      setStatus("");
      if (id === "textlab")   await renderTextLab(b, setStatus);
      else if (id === "clipboard") await renderClipBoard(b, setStatus, askConfirm);
      else if (id === "passgen")   await renderPassGen(b, setStatus);
      else if (id === "hotkeylist")await renderHotkeyList(b, setStatus);
      else if (id === "focusblock")await renderFocusBlock(b, setStatus);
      else if (id === "linkkit")   await renderLinkKit(b, setStatus);
      else if (id === "tradx")     await renderTradX(b, setStatus);
      else if (id === "pdfkit")    await renderPdfKit(b, setStatus);
      else if (id === "ziptools")  await renderZipTools(b, setStatus);
      else if (id === "renamer")   await renderRenamer(b, setStatus);
      else if (id === "inboxsort") await renderInboxSort(b, setStatus);
      else if (id === "shellkit")  await renderShellKit(b, setStatus);
    },
  });

  await waitNs("utilkit.textlab", null, 8000);
  await setSegment("textlab", { silent: false });
}
