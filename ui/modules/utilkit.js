/**
 * Copyright (C) 2026 Mr-Aurevo-X
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
/**
 * UtilKit — native DOM in-hub module (H7, no iframe).
 * Segments: TextLab · ClipBoard · PassGen · HotkeyList · FocusBlock
 *           LinkKit · Trad-X · PdfKit · ZipTools · Renamer · InboxSort · ShellKit
 */
import { mountModuleShell, waitNs, esc, apiNs } from "./_in_hub.js";
import { t, trBackend, locale } from "../i18n.js";
import { createFocusTimer, formatTime } from "./focus_timer.js";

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
          <option value="uuid">${esc(t("ukTextLabModeUuid"))}</option>
          <option value="regex">Test regex</option>
          <option value="diff">${esc(t("ukTextLabModeDiff"))}</option>
        </select>
        <button class="btn accent" id="tlRun">${esc(t("ukRun"))}</button>
        <button class="btn ghost" id="tlCopy" style="margin-left:auto;">📋 ${esc(t("ukCopy"))}</button>
      </div>
      <div id="tlInputArea">
        <textarea id="tlInput" style="width:100%;height:90px;resize:vertical;background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text);font:inherit;font-size:0.84rem;"></textarea>
        <div id="tlExtra" style="margin-top:6px;display:none;">
          <input id="tlInput2" type="text" placeholder="${esc(t("ukTextLabPlaceholderDiffB"))}" style="width:100%;"/>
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
    inputEl.placeholder = m === "regex" ? t("ukTextLabPlaceholderRegex") : m === "diff" ? t("ukTextLabPlaceholderDiffA") : t("ukTextLabPlaceholderInput");
  });

  runBtn.addEventListener("click", async () => {
    const api = apiNs("utilkit.textlab");
    if (!api) { setStatus(t("ukTextLabApiUnavailable"), "error"); return; }
    const m = modeEl.value;
    const text = inputEl.value;
    setStatus(t("commonEllipsis"));
    let res;
    try {
      if (m === "json") {
        res = await api.format_json(text, "pretty", 2);
        resultEl.textContent = res?.ok ? res.result || res.text || text : t("commonError", { err: res?.error || "?" });
      } else if (m === "b64enc") {
        res = await api.b64_encode(text);
        resultEl.textContent = res?.ok ? res.result || res.encoded || "" : t("commonError", { err: res?.error || "?" });
      } else if (m === "b64dec") {
        res = await api.b64_decode(text);
        resultEl.textContent = res?.ok ? res.result || res.decoded || "" : t("commonError", { err: res?.error || "?" });
      } else if (m === "uuid") {
        res = await api.new_uuid(4);
        resultEl.textContent = res?.ok ? res.uuid || res.result || "" : t("commonError", { err: res?.error || "?" });
      } else if (m === "regex") {
        res = await api.test_regex(patternEl.value, text, flagsEl.value);
        if (res?.ok) {
          const matches = res.matches || res.result || [];
          resultEl.textContent = matches.length ? `${t("ukTextLabMatchCount", { n: matches.length })}\n` + matches.map(m => JSON.stringify(m)).join("\n") : t("ukTextLabNoMatch");
        } else resultEl.textContent = t("commonError", { err: res?.error || "?" });
      } else if (m === "diff") {
        res = await api.diff_texts(text, input2El.value, 3);
        resultEl.textContent = res?.ok ? (res.diff || res.result || t("ukTextLabIdentical")) : t("commonError", { err: res?.error || "?" });
      }
      setStatus(res?.ok ? "" : t("commonError", { err: "?" }), res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  copyBtn.addEventListener("click", () => {
    const txt = resultEl.textContent;
    if (txt) navigator.clipboard?.writeText(txt).catch(() => {});
    setStatus(t("commonCopied"), "ok");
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
      <button type="button" class="btn accent hub-seg-btn is-active" data-cb-tab="history">${esc(t("ukCbTabHistory"))}</button>
      <button type="button" class="btn hub-seg-btn" data-cb-tab="snippets">${esc(t("ukCbTabSnippets"))}</button>
    </div>

    <div id="cbPanelHistory">
      <div class="panel" style="margin-bottom:8px;">
        <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <button class="btn accent" id="cbRefresh">🔄 ${esc(t("commonRefresh"))}</button>
          <input id="cbFilter" type="search" placeholder="${esc(t("commonFilter"))}" style="flex:1;min-width:140px;"/>
          <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;margin-left:auto;">
            <input type="checkbox" id="cbClearOnExit"/> ${esc(t("ukCbClearOnExit"))}
          </label>
          <button class="btn ghost" id="cbClear">🗑 ${esc(t("ukCbClear"))}</button>
        </div>
        <p class="meta" style="margin-bottom:6px;">${esc(t("ukCbCurrent"))} <span id="cbCurrent">—</span></p>
        <div id="cbList" class="table-wrap" style="max-height:240px;overflow:auto;"></div>
        <p class="meta" id="cbMeta" style="margin-top:6px;"></p>
      </div>
      <div class="panel">
        <div class="toolbar-row">
          <input id="cbText" type="text" placeholder="${esc(t("ukCbCopyPlaceholder"))}" style="flex:1;"/>
          <button class="btn accent" id="cbCopyBtn">📋 ${esc(t("ukCopy"))}</button>
        </div>
      </div>
    </div>

    <div id="cbPanelSnippets" hidden>
      <div class="panel" style="margin-bottom:8px;">
        <div class="toolbar-row" style="margin-bottom:8px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;">
            <input type="checkbox" id="cbLiveExpand"/> ${esc(t("ukCbLiveExpand"))}
          </label>
          <span class="meta" style="margin-left:8px;">Trigger + Space / Enter / Tab</span>
        </div>
        <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <input id="cbSnipTrigger" type="text" placeholder="ex: /sig" style="width:120px;"/>
          <input id="cbSnipBody" type="text" placeholder="${esc(t("ukCbSnipBodyPh"))}" style="flex:1;min-width:160px;"/>
          <button class="btn accent" id="cbSnipSave">${esc(t("ukCbSnipSave"))}</button>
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
      listEl.innerHTML = `<p class="empty-state">${items.length ? esc(t("ukCbEmptyFilter")) : esc(t("ukCbEmptyHistory"))}</p>`;
    } else {
      listEl.innerHTML = `<table class="data"><thead><tr><th style="width:36px;"></th><th>${esc(t("ukCbColText"))}</th><th style="width:140px;">${esc(t("ukCbColDate"))}</th></tr></thead><tbody>
        ${list.map((it) => `<tr data-id="${esc(it.id || "")}" class="${it.pinned ? "pinned" : ""}">
          <td><button type="button" class="btn ghost" data-pin="${esc(it.id || "")}" title="${esc(t("ukCbPinTitle"))}" style="padding:2px 8px;">${it.pinned ? "★" : "☆"}</button></td>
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
            setStatus(t("ukCbCopiedClipboard"), "ok");
          } else setStatus(res?.error || t("ukCbCopyFail"), "error");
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
            setStatus(it.pinned ? t("ukCbUnpinned") : t("ukCbPinned"), "ok");
            const hist = await api.get_history();
            if (hist?.ok) items = hist.items || [];
            renderHistory();
          } else setStatus(res?.error || t("ukCbPinFail"), "error");
        });
      });
    }
    metaEl.textContent = t("ukCbMetaEntries", { shown: list.length, total: items.length });
  }

  async function refreshSnippets() {
    const api = apiNs("utilkit.clipboard");
    if (!api?.list_snippets) {
      snipListEl.innerHTML = '<p class="empty-state">' + esc(t("commonApiUnavailable")) + '</p>';
      return;
    }
    try {
      const res = await api.list_snippets();
      if (liveEl && res) liveEl.checked = !!res.liveEnabled;
      const snips = res?.items || [];
      if (!snips.length) {
        snipListEl.innerHTML = '<p class="empty-state">' + esc(t("ukCbEmptySnippets")) + '</p>';
        return;
      }
      snipListEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("ukCbColTrigger"))}</th><th>${esc(t("ukCbColText"))}</th><th style="width:48px;"></th></tr></thead><tbody>
        ${snips.map((it) => `<tr>
          <td><code>${esc(it.trigger || "")}</code></td>
          <td class="wrap" style="max-width:320px;" title="${esc(it.body || "")}">${esc(String(it.body || "").slice(0, 80))}${String(it.body || "").length > 80 ? "…" : ""}</td>
          <td><button type="button" class="btn ghost" data-del-snip="${esc(it.id || "")}" title="${esc(t("commonDelete"))}">×</button></td>
        </tr>`).join("")}
      </tbody></table>`;
      snipListEl.querySelectorAll("[data-del-snip]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const api2 = apiNs("utilkit.clipboard");
          if (!api2?.delete_snippet) return;
          const ok = askConfirm
            ? await askConfirm(t("ukCbConfirmDeleteSnip"), t("confirmTitle"))
            : window.confirm(t("ukCbConfirmDeleteSnip"));
          if (!ok) return;
          await api2.delete_snippet(btn.getAttribute("data-del-snip"));
          setStatus(t("ukCbSnipDeleted"), "ok");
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
      setStatus(t("commonApiUnavailable"), "error");
      return;
    }
    try {
      if (api.poll_clipboard) {
        const poll = await api.poll_clipboard();
        if (poll?.ok) {
          currentEl.textContent = poll.text || "—";
          if (poll.changed) setStatus(t("ukCbNewTextDetected"), "ok");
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
      setStatus(clearOnExitEl.checked ? t("ukCbClearOnExitYes") : t("ukCbClearOnExitNo"), "ok");
    }
  });

  body.querySelector("#cbClear").addEventListener("click", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api) return;
    const ok = askConfirm
      ? await askConfirm(t("ukCbConfirmClearHist"), t("confirmTitle"))
      : window.confirm(t("ukCbConfirmClearHist"));
    if (!ok) return;
    const res = await api.clear_history();
    if (res?.ok) {
      const hist = await api.get_history();
      items = hist?.items || [];
      renderHistory();
      setStatus(t("ukCbHistoryCleared"), "ok");
    } else setStatus(res?.error || t("commonFail"), "error");
  });

  body.querySelector("#cbCopyBtn").addEventListener("click", async () => {
    const api = apiNs("utilkit.clipboard");
    const t = body.querySelector("#cbText").value.trim();
    if (!t || !api) return;
    const res = await api.copy_text(t);
    if (res?.ok) {
      body.querySelector("#cbText").value = "";
      currentEl.textContent = t;
      setStatus(t("commonCopiedBang"), "ok");
      await tick();
    } else setStatus(res?.error || t("ukCbCopyFail"), "error");
  });

  liveEl.addEventListener("change", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api?.set_live_expand) {
      setStatus(t("commonApiUnavailable"), "error");
      return;
    }
    await api.set_live_expand(!!liveEl.checked);
    setStatus(liveEl.checked ? t("ukCbLiveOn") : t("ukCbLiveOff"), "ok");
  });

  body.querySelector("#cbSnipSave").addEventListener("click", async () => {
    const api = apiNs("utilkit.clipboard");
    if (!api?.save_snippet) {
      setStatus(t("commonApiUnavailable"), "error");
      return;
    }
    const trigger = body.querySelector("#cbSnipTrigger").value.trim();
    const snipBody = body.querySelector("#cbSnipBody").value;
    const r = await api.save_snippet(trigger, snipBody);
    if (r?.ok) {
      body.querySelector("#cbSnipTrigger").value = "";
      body.querySelector("#cbSnipBody").value = "";
      setStatus(t("ukCbSnipSaved"), "ok");
      await refreshSnippets();
    } else setStatus(r?.error || t("ukCbSnipSaveFail"), "error");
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
          <option value="password">${esc(t("ukPgModePassword"))}</option>
          <option value="passphrase">${esc(t("ukPgModePassphrase"))}</option>
          <option value="pin">${esc(t("ukPgModePin"))}</option>
          <option value="hex">${esc(t("ukPgModeHex"))}</option>
          <option value="pronounceable">${esc(t("ukPgModePronounceable"))}</option>
        </select>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("ukPgLength"))} <input id="pgLen" type="number" min="4" max="128" value="20" style="width:62px;"/></label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("ukPgCount"))} <input id="pgCount" type="number" min="1" max="20" value="3" style="width:48px;"/></label>
        <button class="btn accent" id="pgGen">⚡ ${esc(t("ukPgGenerate"))}</button>
      </div>
      <div id="pgOpts" style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px;font-size:0.84rem;">
        <label><input type="checkbox" id="pgLower" checked/> a–z</label>
        <label><input type="checkbox" id="pgUpper" checked/> A–Z</label>
        <label><input type="checkbox" id="pgDigits" checked/> 0–9</label>
        <label><input type="checkbox" id="pgSymb" checked/> ${esc(t("ukPgSymbols"))}</label>
        <label><input type="checkbox" id="pgAmbi" checked/> ${esc(t("ukPgExcludeAmbiguous"))}</label>
      </div>
      <div id="pgResults" style="display:flex;flex-direction:column;gap:6px;min-height:32px;"></div>
    </div>
    <div class="panel">
      <div class="toolbar-row" style="margin-bottom:6px;">
        <input id="pgAnalyze" type="text" placeholder="${esc(t("ukPgAnalyzePh"))}" style="flex:1;"/>
        <button class="btn" id="pgAnalyzeBtn">${esc(t("ukPgAnalyze"))}</button>
      </div>
      <div id="pgAnalyzeResult" class="meta"></div>
    </div>`;

  const modeEl = body.querySelector("#pgMode");
  const optsEl = body.querySelector("#pgOpts");

  function updateOptsVisibility() {
    optsEl.style.display = modeEl.value === "password" ? "" : "none";
  }
  modeEl.addEventListener("change", updateOptsVisibility);

  function strengthLabel(s) {
    const map = {
      weak: t("ukPgStrengthWeak"),
      fair: t("ukPgStrengthFair"),
      strong: t("ukPgStrengthStrong"),
      very_strong: t("ukPgStrengthVeryStrong"),
      ludicrous: t("ukPgStrengthLudicrous"),
    };
    return map[s] || s;
  }
  const STRENGTH_COLOR = { weak: "var(--err,#e03545)", fair: "var(--warn,#f5a623)", strong: "var(--ok,#3dd68c)", very_strong: "var(--ok,#3dd68c)", ludicrous: "var(--ok,#3dd68c)" };

  body.querySelector("#pgGen").addEventListener("click", async () => {
    const api = apiNs("utilkit.passgen");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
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
      setStatus(t("ukPgSelectCharset"), "error"); return;
    }
    setStatus(t("commonEllipsis"));
    try {
      const res = await api.generate(mode, length, count, lower, upper, digits, symbols, excludeAmbiguous, true);
      if (!res?.ok) { setStatus(t("commonError", { err: res?.error || "?" }), "error"); return; }
      const items = res?.items || (res?.password ? [res] : []);
      const container = body.querySelector("#pgResults");
      container.innerHTML = items.map(it => {
        const s = it.strength || "";
        const sLabel = strengthLabel(s);
        const sColor = STRENGTH_COLOR[s] || "var(--muted)";
        return `
          <div style="display:flex;align-items:center;gap:8px;background:var(--bg0);border-radius:8px;border:1px solid var(--border);padding:6px 10px;">
            <code style="flex:1;font-family:var(--mono,monospace);font-size:0.88rem;word-break:break-all;">${esc(it.password||"")}</code>
            <span class="meta" style="white-space:nowrap;color:${sColor};">${esc(sLabel)}${it.entropyBits ? ` (${esc(it.entropyBits)}b)` : ""}</span>
            <button class="action-btn" data-pw="${esc(it.password||"")}">📋</button>
          </div>`;
      }).join("");
      container.querySelectorAll("[data-pw]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const a = apiNs("utilkit.passgen");
          if (a) await a.copy_text(btn.getAttribute("data-pw"));
          setStatus(t("commonCopiedBang"), "ok"); setTimeout(() => setStatus(""), 1500);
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
      const sLabel = strengthLabel(s);
      body.querySelector("#pgAnalyzeResult").textContent =
        res?.ok ? t("ukPgAnalyzeResult", { strength: sLabel, bits: res.entropyBits, len: res.length, charset: res.charsetSize }) : (res?.error || "?");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderHotkeyList(body, setStatus) {
  body.innerHTML = `
    <div class="panel flex-fill">
      <div class="toolbar-row" style="padding:10px 14px 8px;border-bottom:1px solid var(--border);">
        <input id="hkSearch" type="search" placeholder="${esc(t("commonFilter"))}" style="flex:1;max-width:260px;"/>
        <button class="btn ghost" id="hkRefresh" style="margin-left:auto;">🔄</button>
      </div>
      <div class="table-wrap" id="hkTable"></div>
    </div>`;

  let allRows = [];

  async function load() {
    const api = apiNs("utilkit.hotkeylist");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("commonEllipsis"));
    try {
      const res = await api.list_hotkeys();
      allRows = res?.hotkeys || [];
      render(body.querySelector("#hkSearch").value);
      setStatus(res?.ok ? "" : (res?.error || t("commonError", { err: "?" })), res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  }

  function render(filter) {
    const q = (filter || "").toLowerCase();
    const rows = q ? allRows.filter(r => (r.combo+r.action+r.actionFr).toLowerCase().includes(q)) : allRows;
    const tableEl = body.querySelector("#hkTable");
    if (!rows.length) { tableEl.innerHTML = '<p class="empty-state">' + esc(t("ukHkEmpty")) + '</p>'; return; }
    tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("ukHkColShortcut"))}</th><th>${esc(t("ukHkColAction"))}</th><th>${esc(t("ukHkColSource"))}</th></tr></thead><tbody>
      ${rows.map(r => `<tr>
        <td><code style="font-family:var(--mono,monospace);font-size:0.8rem;">${esc(r.combo||"")}</code></td>
        <td>${esc((locale() === "en-US" ? r.action : r.actionFr) || r.action || "")}</td>
        <td class="meta">${esc(r.source === "registry" ? t("ukHkSourceRegistry") : r.source === "static" ? "Windows" : r.source || "")}</td>
      </tr>`).join("")}
    </tbody></table>`;
  }

  body.querySelector("#hkSearch").addEventListener("input", (e) => render(e.target.value));
  body.querySelector("#hkRefresh").addEventListener("click", load);
  await load();
}

/* Kept out of the page: the countdown goes on while another tool is shown. */
const focusTimer = createFocusTimer();
let _fbTick = null;
const FB_RING = 2 * Math.PI * 52;

function _stopFocusTick() {
  clearInterval(_fbTick);
  _fbTick = null;
}

function mountFocusTimer(body) {
  const $ = (id) => body.querySelector(id);
  const labels = { idle: t("ukFbTimerIdle"), running: t("ukFbTimerRunning"), paused: t("ukFbTimerPaused"), done: t("ukFbTimerDone") };

  function paint() {
    const s = focusTimer.state();
    const isBreak = s.mode === "break";
    $("#fbTime").textContent = formatTime(s.secondsLeft);
    $("#fbRing").style.strokeDashoffset = String(FB_RING * (1 - s.ratio));
    $("#fbRing").style.stroke = isBreak ? "var(--ok,#3dd68c)" : "var(--accent)";
    $("#fbTimerState").textContent = labels[s.phase];
    $("#fbStart").textContent = s.phase === "running" ? t("ukFbTimerPause") : t("ukFbTimerStart");
    for (const [id, on] of [["#fbTabWork", !isBreak], ["#fbTabBreak", isBreak]]) {
      $(id).classList.toggle("is-active", on);
      $(id).setAttribute("aria-pressed", String(on));
    }
    if (s.phase !== "running") _stopFocusTick();
    else if (!_fbTick) _fbTick = setInterval(paint, 250);
  }

  function showMinutes() {
    const { minutes } = focusTimer.state();
    $("#fbWork").value = minutes.work;
    $("#fbBreak").value = minutes.break;
    paint();
  }

  const on = (id, event, fn) => $(id).addEventListener(event, fn);
  on("#fbTabWork", "click", () => { focusTimer.setMode("work"); paint(); });
  on("#fbTabBreak", "click", () => { focusTimer.setMode("break"); paint(); });
  on("#fbStart", "click", () => { focusTimer.startPause(); paint(); });
  on("#fbReset", "click", () => { focusTimer.reset(); paint(); });
  on("#fbWork", "change", (e) => { focusTimer.setMinutes("work", e.target.value); showMinutes(); });
  on("#fbBreak", "change", (e) => { focusTimer.setMinutes("break", e.target.value); showMinutes(); });

  _stopFocusTick();
  showMinutes();
  return showMinutes;
}

async function renderFocusBlock(body, setStatus) {
  body.innerHTML = `
    <div class="card-grid" style="margin-bottom:10px;" id="fbCards">
      <div class="card hub-skel" style="height:80px;"></div>
      <div class="card hub-skel" style="height:80px;"></div>
    </div>
    <div class="panel" style="margin-bottom:8px;display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
      <div style="position:relative;width:120px;height:120px;flex:none;">
        <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true" style="transform:rotate(-90deg);">
          <circle cx="60" cy="60" r="52" fill="none" stroke-width="7" style="stroke:var(--border);"/>
          <circle id="fbRing" cx="60" cy="60" r="52" fill="none" stroke-width="7" stroke-dasharray="${FB_RING}"/>
        </svg>
        <div id="fbTime" role="timer" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:1.5rem;font-weight:600;font-variant-numeric:tabular-nums;"></div>
      </div>
      <div style="display:grid;gap:10px;justify-items:start;">
        <div style="display:flex;gap:4px;">
          <button type="button" class="hub-seg-btn" id="fbTabWork">${esc(t("ukFbTimerWork"))}</button>
          <button type="button" class="hub-seg-btn" id="fbTabBreak">${esc(t("ukFbTimerBreak"))}</button>
        </div>
        <span id="fbTimerState" class="meta" role="status"></span>
        <div class="toolbar-row">
          <button type="button" class="btn accent" id="fbStart"></button>
          <button type="button" class="btn" id="fbReset">${esc(t("ukFbTimerReset"))}</button>
        </div>
      </div>
    </div>
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukFbConfig"))}</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("ukFbWorkMin"))} <input id="fbWork" type="number" min="1" max="180" value="25" style="width:62px;"/></label>
        <label style="display:flex;align-items:center;gap:4px;font-size:0.84rem;">${esc(t("ukFbBreakMin"))} <input id="fbBreak" type="number" min="1" max="60" value="5" style="width:62px;"/></label>
        <button class="btn accent" id="fbSaveCfg">${esc(t("commonSave"))}</button>
      </div>
      <div style="font-size:0.82rem;margin-bottom:6px;color:var(--muted);">${esc(t("ukFbBlockedDomains"))}</div>
      <textarea id="fbDomains" style="width:100%;height:80px;resize:vertical;background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text);font:inherit;font-size:0.82rem;font-family:var(--mono,monospace);" placeholder="exemple.com&#10;facebook.com&#10;youtube.com"></textarea>
    </div>
    <div class="toolbar-row">
      <button class="btn accent" id="fbEnable">▶ ${esc(t("ukFbEnable"))}</button>
      <button class="btn danger" id="fbDisable">■ ${esc(t("ukFbDisable"))}</button>
    </div>`;

  const showMinutes = mountFocusTimer(body);

  async function loadStatus() {
    const api = apiNs("utilkit.focusblock");
    if (!api) return;
    try {
      const res = await api.status();
      const cfg = await api.get_config();
      const isBlocked = res?.blocked;
      body.querySelector("#fbCards").innerHTML = `
        <div class="card">
          <span class="label">${esc(t("ukFbStatus"))}</span>
          <span class="value" style="color:${isBlocked ? "var(--ok,#3dd68c)" : "var(--muted)"}">${isBlocked ? "🔒 " + esc(t("ukFbActive")) : "⬜ " + esc(t("ukFbInactive"))}</span>
        </div>
        <div class="card">
          <span class="label">${esc(t("ukFbDomains"))}</span>
          <span class="value">${esc(String(res?.domainCount ?? "—"))}</span>
        </div>`;
      if (cfg?.ok && cfg.config) {
        const c = cfg.config;
        focusTimer.loadSaved(c.workMin, c.breakMin);
        showMinutes();
        body.querySelector("#fbDomains").value = (c.domains || []).join("\n");
      }
    } catch (_) {}
  }

  async function guardedAction(action, fn) {
    const api = apiNs("utilkit.focusblock");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const prep = await api.prepare_action(action, {});
    if (!prep?.ok || !prep.token) { setStatus(t("commonConfirmDenied"), "error"); return; }
    setStatus(t("commonEllipsis"));
    try {
      const res = await fn(prep.token);
      setStatus(res?.ok ? t("commonOk") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
    if (!prep?.ok || !prep.token) { setStatus(t("commonConfirmDenied"), "error"); return; }
    setStatus(t("commonEllipsis"));
    try {
      const res = await api.set_config(workMin, breakMin, domains, prep.token);
      setStatus(res?.ok ? t("ukFbConfigSaved") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
        <button class="btn accent" id="lkScan">🔍 ${esc(t("ukLkScanBroken"))}</button>
        <span id="lkCount" class="meta" style="margin-left:10px;"></span>
      </div>
      <div class="table-wrap" id="lkTable" style="max-height:180px;overflow:auto;"></div>
    </div>
    <div class="panel">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukLkCreateTitle"))}</div>
      <div style="display:grid;gap:6px;">
        <input id="lkTarget" type="text" placeholder="${esc(t("ukLkTargetPh"))}"/>
        <input id="lkDest" type="text" placeholder="${esc(t("ukLkDestPh"))}"/>
        <input id="lkArgs" type="text" placeholder="${esc(t("ukLkArgsPh"))}"/>
        <button class="btn accent" id="lkCreate">${esc(t("ukLkCreate"))}</button>
      </div>
    </div>`;

  const tableEl = body.querySelector("#lkTable");
  let brokenList = [];

  body.querySelector("#lkScan").addEventListener("click", async () => {
    const api = apiNs("utilkit.linkkit");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("ukLkScanning"));
    try {
      const res = await api.scan_broken();
      brokenList = res?.broken || res?.shortcuts || [];
      const count = brokenList.length;
      body.querySelector("#lkCount").textContent = t("ukLkBrokenCount", { n: count });
      if (!count) { tableEl.innerHTML = '<p class="empty-state">' + esc(t("ukLkNoBroken")) + '</p>'; setStatus(t("ukLkClean"), "ok"); return; }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("ukLkColShortcut"))}</th><th>${esc(t("ukLkColMissingTarget"))}</th><th></th></tr></thead><tbody>
        ${brokenList.map(s => `<tr>
          <td class="wrap">${esc((s.name||s.path||"").slice(0,60))}</td>
          <td class="meta wrap">${esc((s.target||s.targetPath||"").slice(0,60))}</td>
          <td><button class="action-btn danger" data-path="${esc(s.path||s.lnk||"")}">🗑 ${esc(t("commonDelete"))}</button></td>
        </tr>`).join("")}
      </tbody></table>`;
      tableEl.querySelectorAll("[data-path]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const a = apiNs("utilkit.linkkit");
          if (!a) return;
          const p = btn.getAttribute("data-path");
          if (!window.confirm(t("ukLkConfirmDelete", { path: p }))) return;
          setStatus(t("ukLkDeleting"));
          const prep = await a.prepare_action("delete_shortcut", { path: p });
          if (!prep?.ok || !prep.token) {
            setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
            return;
          }
          const r = await a.delete_shortcut(p, prep.token);
          setStatus(r?.ok ? t("ukLkDeleted") : t("commonError", { err: r?.error || "?" }), r?.ok ? "ok" : "error");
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
    if (!target || !dest) { setStatus(t("ukLkTargetDestRequired"), "error"); return; }
    if (!window.confirm(t("ukLkConfirmCreate", { path: dest }))) return;
    setStatus(t("ukLkCreating"));
    try {
      const payload = { link_path: dest, target, arguments: args, workdir: "" };
      const prep = await api.prepare_action("create_lnk", payload);
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = await api.create_lnk(dest, target, args, "", prep.token);
      setStatus(res?.ok ? t("ukLkCreated") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
      if (res?.ok) { body.querySelector("#lkTarget").value = ""; body.querySelector("#lkDest").value = ""; }
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderTradX(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukTxSetupTitle"))}</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <select id="txProvider" style="width:200px;" aria-label="${esc(t("ukTxProvider"))}">
          <option value="deepl-free">${esc(t("ukTxProvDeeplFree"))}</option>
          <option value="deepl-pro">${esc(t("ukTxProvDeeplPro"))}</option>
          <option value="google">${esc(t("ukTxProvGoogle"))}</option>
        </select>
        <input id="txKey" type="password" autocomplete="off" spellcheck="false" style="flex:1;min-width:180px;" placeholder="${esc(t("ukTxKeyPlaceholder"))}">
        <button class="btn" id="txKeySave">${esc(t("ukTxKeySave"))}</button>
        <button class="btn ghost" id="txKeyClear">${esc(t("ukTxKeyClear"))}</button>
      </div>
      <div id="txKeyState" class="meta" style="margin-top:6px;"></div>
      <div class="meta" style="margin-top:4px;">${esc(t("ukTxSendNotice"))}</div>
    </div>
    <div class="panel">
      <div class="toolbar-row" style="margin-bottom:8px;">
        <select id="txSrc" style="width:120px;"><option value="auto">${esc(t("ukTxAuto"))}</option></select>
        <span style="color:var(--muted);">→</span>
        <select id="txDst" style="width:120px;"><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option><option value="de">Deutsch</option></select>
        <button class="btn accent" id="txTranslate" style="margin-left:auto;">${esc(t("ukTxTranslate"))}</button>
      </div>
      <textarea id="txInput" style="width:100%;height:80px;resize:vertical;background:var(--bg1);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text);font:inherit;font-size:0.85rem;" placeholder="${esc(t("ukTxPlaceholder"))}"></textarea>
      <div style="margin-top:10px;font-size:0.72rem;color:var(--muted);margin-bottom:4px;">${esc(t("ukTxResult"))}</div>
      <div id="txResult" style="background:var(--bg0);border:1px solid var(--border);border-radius:8px;padding:10px;min-height:60px;font-size:0.88rem;white-space:pre-wrap;"></div>
      <div class="toolbar-row" style="margin-top:6px;">
        <button class="btn ghost" id="txCopy">📋 ${esc(t("ukTxCopyResult"))}</button>
      </div>
    </div>`;

  const srcEl = body.querySelector("#txSrc");
  const dstEl = body.querySelector("#txDst");
  const inputEl = body.querySelector("#txInput");
  const resultEl = body.querySelector("#txResult");
  const providerEl = body.querySelector("#txProvider");
  const keyEl = body.querySelector("#txKey");
  const keyStateEl = body.querySelector("#txKeyState");
  const translateBtn = body.querySelector("#txTranslate");
  const providerName = (p) => t({ "deepl-free": "ukTxProvDeeplFree", "deepl-pro": "ukTxProvDeeplPro", google: "ukTxProvGoogle" }[p] || "ukTxProvider");

  // The page only learns whether a key is set and for which service, never the key itself.
  function showSetup(res) {
    const on = !!res?.configured;
    if (on && res.provider) providerEl.value = res.provider;
    keyStateEl.textContent = on ? t("ukTxKeySet", { p: providerName(res.provider) }) : t("ukTxNoKey");
    translateBtn.disabled = !on;
    body.querySelector("#txKeyClear").disabled = !on;
  }

  async function loadSetup() {
    const api = apiNs("utilkit.tradx");
    if (!api) return;
    try { showSetup(await api.get_translation_setup()); } catch (_) { showSetup(null); }
  }

  body.querySelector("#txKeySave").addEventListener("click", async () => {
    const api = apiNs("utilkit.tradx");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const key = keyEl.value.trim();
    if (!key) return;
    try {
      const res = await api.set_api_key(providerEl.value, key);
      keyEl.value = "";
      if (res?.ok) { showSetup(res); setStatus(t("ukTxKeySaved"), "ok"); }
      else setStatus(t("commonError", { err: res?.error || "?" }), "error");
    } catch (e) { keyEl.value = ""; setStatus(String(e), "error"); }
  });

  body.querySelector("#txKeyClear").addEventListener("click", async () => {
    const api = apiNs("utilkit.tradx");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    try { showSetup(await api.clear_api_key()); setStatus(t("ukTxKeyCleared"), "ok"); }
    catch (e) { setStatus(String(e), "error"); }
  });

  async function loadLangs() {
    const api = apiNs("utilkit.tradx");
    if (!api) return;
    try {
      const res = await api.list_languages();
      const langs = (res?.languages || res?.all || []).filter((l) => (l.code || l.id || l) !== "auto");
      if (langs.length) {
        let names = null;
        try { names = new Intl.DisplayNames([locale()], { type: "language" }); } catch (_) {}
        const nameOf = (l) => {
          const code = String(l.code || l.id || l);
          const n = names?.of(code);
          return n && n !== code ? n.charAt(0).toLocaleUpperCase(locale()) + n.slice(1) : (l.name || l.label || code);
        };
        const opts = langs.map(l => `<option value="${esc(l.code||l.id||l)}">${esc(nameOf(l))}</option>`).join("");
        srcEl.innerHTML = `<option value="auto">${esc(t("ukTxAuto"))}</option>` + opts;
        dstEl.innerHTML = opts;
        dstEl.value = "fr";
      }
    } catch (_) {}
  }

  translateBtn.addEventListener("click", async () => {
    const api = apiNs("utilkit.tradx");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const text = inputEl.value.trim();
    if (!text) return;
    setStatus(t("ukTxTranslating"));
    try {
      const res = await api.translate_text(text, srcEl.value, dstEl.value);
      resultEl.textContent = res?.ok ? (res.text || "") : t("commonError", { err: res?.error || "?" });
      setStatus(res?.ok ? "" : t("commonError", { err: res?.error || "?" }), res?.ok ? "" : "error");
      if (res?.code === "no_key") showSetup(null);
    } catch (e) { setStatus(String(e), "error"); }
  });

  body.querySelector("#txCopy").addEventListener("click", () => {
    const text = resultEl.textContent;
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setStatus(t("commonCopied"), "ok"); setTimeout(() => setStatus(""), 1500);
  });

  await loadSetup();
  await loadLangs();
}

async function renderPdfKit(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukPdfMergeTitle"))}</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="pdfPickFiles">📂 ${esc(t("ukPdfPickFiles"))}</button>
        <span id="pdfFileCount" class="meta">${esc(t("ukPdfFileCount", { n: 0 }))}</span>
        <button class="btn" id="pdfPickSave" style="margin-left:auto;">💾 ${esc(t("ukPdfPickSave"))}</button>
        <button class="btn accent" id="pdfMerge">⚡ ${esc(t("ukPdfMerge"))}</button>
      </div>
      <div id="pdfFileList" class="meta" style="margin-top:6px;font-family:var(--mono,monospace);white-space:pre-wrap;max-height:80px;overflow:auto;"></div>
    </div>
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukPdfSplitTitle"))}</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="pdfPickSrc">📄 ${esc(t("ukPdfPickSrc"))}</button>
        <span id="pdfSrcName" class="meta">—</span>
        <button class="btn" id="pdfPickDest">📁 ${esc(t("ukPdfPickDestFolder"))}</button>
        <span id="pdfDestName" class="meta">—</span>
        <button class="btn accent" id="pdfSplit">✂ ${esc(t("ukPdfSplit"))}</button>
        <button class="btn" id="pdfCompress">🗜 ${esc(t("ukPdfCompress"))}</button>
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
      body.querySelector("#pdfFileCount").textContent = t("ukPdfFileCount", { n: selectedPaths.length });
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
    if (!api || !selectedPaths.length || !savePath) { setStatus(t("ukPdfSelectFilesDest"), "error"); return; }
    setStatus(t("ukPdfMerging"));
    try {
      const res = await api.merge_pdfs(selectedPaths, savePath);
      setStatus(res?.ok ? t("ukPdfMerged", { name: (savePath).split(/[/\\]/).pop() }) : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
    if (!api || !srcPath || !destFolder) { setStatus(t("ukPdfSelectSrcDest"), "error"); return; }
    setStatus(t("ukPdfSplitting"));
    try {
      const res = await api.split_pdf(srcPath, destFolder);
      setStatus(res?.ok ? t("ukPdfSplitCount", { n: res.count }) : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
  body.querySelector("#pdfCompress").addEventListener("click", async () => {
    const api = apiNs("utilkit.pdfkit");
    if (!api || !srcPath || !destFolder) { setStatus(t("ukPdfSelectSrcDest"), "error"); return; }
    const outPath = destFolder + "\\" + srcPath.split(/[/\\]/).pop().replace(/\.pdf$/i, "_compressed.pdf");
    setStatus(t("ukPdfCompressing"));
    try {
      const res = await api.compress_pdf(srcPath, outPath);
      if (res?.ok) {
        const ratio = res.srcSize && res.dstSize ? Math.round((1 - res.dstSize/res.srcSize)*100) : 0;
        setStatus(t("ukPdfCompressed", { ratio }), "ok");
      } else setStatus(t("commonError", { err: res?.error || "?" }), "error");
    } catch (e) { setStatus(String(e), "error"); }
  });
}

async function renderZipTools(body, setStatus) {
  body.innerHTML = `
    <div class="panel" style="margin-bottom:8px;">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukZtCreateTitle"))}</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="ztPickFolder">📁 ${esc(t("ukZtPickFolder"))}</button>
        <span id="ztFolderName" class="meta">—</span>
        <button class="btn" id="ztPickSave" style="margin-left:auto;">💾 ${esc(t("ukZtPickSave"))}</button>
        <span id="ztArchiveName" class="meta">—</span>
        <button class="btn accent" id="ztCreate">🗜 ${esc(t("ukZtCreate"))}</button>
      </div>
      <div id="zt7zInfo" class="meta" style="margin-top:6px;"></div>
    </div>
    <div class="panel">
      <div style="font-size:0.88rem;font-weight:600;margin-bottom:8px;">${esc(t("ukZtExtractTitle"))}</div>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:6px;">
        <button class="btn" id="ztPickArchive">📦 ${esc(t("ukZtPickArchive"))}</button>
        <span id="ztExtArchiveName" class="meta">—</span>
        <button class="btn" id="ztPickExtDest" style="margin-left:auto;">📁 ${esc(t("ukZtPickExtDest"))}</button>
        <span id="ztExtDestName" class="meta">—</span>
        <button class="btn accent" id="ztExtract">📤 ${esc(t("ukZtExtract"))}</button>
      </div>
    </div>`;

  let folderPath = "", archivePath = "", extArchivePath = "", extDestPath = "";

  async function check7z() {
    const api = apiNs("utilkit.ziptools");
    if (!api) return;
    const r = await api.seven_zip_available().catch(() => null);
    body.querySelector("#zt7zInfo").textContent = r?.available ? "" : t("ukZt7zMissing");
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
    if (!api || !folderPath || !archivePath) { setStatus(t("ukZtSelectFolderDest"), "error"); return; }
    if (!window.confirm(t("ukZtConfirmCreate", { path: archivePath }))) return;
    setStatus(t("ukZtCreating"));
    try {
      const prep = await api.prepare_action("create_archive", {
        archive_path: archivePath,
        folder_path: folderPath,
      });
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = await api.create_archive(archivePath, folderPath, prep.token);
      setStatus(res?.ok ? t("ukZtArchiveCreated", { size: res.bytes ? Math.round(res.bytes/1024)+"KB" : "" }) : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
    if (!api || !extArchivePath || !extDestPath) { setStatus(t("ukZtSelectArchiveDest"), "error"); return; }
    if (!window.confirm(t("ukZtConfirmExtract", { path: extDestPath }))) return;
    setStatus(t("ukZtExtracting"));
    try {
      const prep = await api.prepare_action("extract_archive", {
        archive_path: extArchivePath,
        dest_folder: extDestPath,
      });
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = await api.extract_archive(extArchivePath, extDestPath, prep.token);
      setStatus(res?.ok ? t("ukZtExtracted", { name: extDestPath.split(/[/\\]/).pop() }) : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  });

  await check7z();
}

async function renderRenamer(body, setStatus) {
  const MODES = [
    { id: "batch", label: t("ukRnModeBatch"), hint: t("ukRnModeBatchHint") },
    { id: "prefix_suffix", label: t("ukRnModePrefixSuffix"), hint: t("ukRnModePrefixSuffixHint") },
    { id: "replace", label: t("ukRnModeReplace"), hint: t("ukRnModeReplaceHint") },
    { id: "regex", label: t("ukRnModeRegex"), hint: t("ukRnModeRegexHint") },
    { id: "date_prefix", label: t("ukRnModeDatePrefix"), hint: t("ukRnModeDatePrefixHint") },
    { id: "numbering", label: t("ukRnModeNumbering"), hint: t("ukRnModeNumberingHint") },
  ];

  body.innerHTML = `
    <div class="panel hub-inhub-scroll" style="margin-bottom:8px;">
      <p class="meta" style="margin:0 0 10px">${esc(t("ukRnBlurb"))}</p>
      <div class="toolbar-row" style="flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <button type="button" class="btn" id="rnPickFolder">${esc(t("ukRnFolder"))}</button>
        <span id="rnFolderName" class="meta">—</span>
        <button type="button" class="btn accent" id="rnPreview" style="margin-left:auto">${esc(t("ukRnPreview"))}</button>
        <button type="button" class="btn danger" id="rnApply" disabled>${esc(t("ukRnRename"))}</button>
        <button type="button" class="btn" id="rnUndo" title="${esc(t("ukRnUndoBatch"))}">${esc(t("ukRnUndoBatch"))}</button>
      </div>
      <div class="toolbar-row" id="rnModeBar" style="flex-wrap:wrap;gap:6px;margin-bottom:10px;" role="tablist" aria-label="${esc(t("ukRnModeAria"))}">
        ${MODES.map(
          (m, i) =>
            `<button type="button" class="btn rn-mode-btn${i === 0 ? " accent" : ""}" data-mode="${esc(m.id)}" aria-pressed="${i === 0 ? "true" : "false"}">${esc(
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
          ${esc(t("ukRnBatchName"))}
          <input id="rnBatchBase" type="text" placeholder="${esc(t("ukRnBatchNamePh"))}" autocomplete="off" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;width:88px">
          ${esc(t("ukRnDigits"))}
          <input id="rnBatchPad" type="number" min="1" max="6" value="3" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;width:88px">
          ${esc(t("ukRnStart"))}
          <input id="rnBatchStart" type="number" min="0" max="999999" value="1" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;width:72px">
          ${esc(t("ukRnSeparator"))}
          <input id="rnBatchSep" type="text" value="_" maxlength="8" />
        </label>`;
    } else if (mode === "prefix_suffix") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:140px;flex:1">
          ${esc(t("ukRnPrefix"))}
          <input id="rnPrefix" type="text" placeholder="${esc(t("ukRnPrefixPh"))}" autocomplete="off" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:140px;flex:1">
          ${esc(t("ukRnSuffix"))}
          <input id="rnSuffix" type="text" placeholder="${esc(t("ukRnSuffixPh"))}" autocomplete="off" />
        </label>`;
    } else if (mode === "replace" || mode === "regex") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:160px;flex:1.2">
          ${mode === "regex" ? esc(t("ukRnPatternRegex")) : esc(t("ukRnPatternSearch"))}
          <input id="rnPattern" type="text" placeholder="${
            esc(mode === "regex" ? t("ukRnPatternPhRegex") : t("ukRnPatternPhSearch"))
          }" autocomplete="off" />
        </label>
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:160px;flex:1">
          ${esc(t("ukRnReplaceWith"))}
          <input id="rnReplace" type="text" placeholder="${esc(t("ukRnReplacePh"))}" autocomplete="off" />
        </label>`;
    } else if (mode === "numbering") {
      optionsEl.innerHTML = `
        <label class="meta" style="display:flex;flex-direction:column;gap:4px;min-width:220px;flex:1">
          ${esc(t("ukRnTemplate"))}
          <input id="rnTemplate" type="text" placeholder="${esc(t("ukRnTemplatePh"))}" autocomplete="off" />
        </label>`;
    } else {
      optionsEl.innerHTML = `<span class="meta">${esc(t("ukRnNoParams"))}</span>`;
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
      setStatus(t("ukRnApiUnavailable"), "error");
      return;
    }
    const r = await api.pick_folder();
    if (r?.ok && r.path) {
      folderPath = r.path;
      body.querySelector("#rnFolderName").textContent = folderPath.split(/[/\\]/).pop();
      setStatus(t("ukRnFolderSelected", { path: folderPath }), "ok");
    } else if (r && r.ok === false) {
      setStatus(r.error || t("ukRnSelectCancelled"), "error");
    }
  });

  body.querySelector("#rnPreview").addEventListener("click", async () => {
    const api = apiNs("utilkit.renamer");
    if (!api?.preview_rename) {
      setStatus(t("commonApiUnavailable"), "error");
      return;
    }
    if (!folderPath) {
      setStatus(t("ukRnSelectFolder"), "error");
      return;
    }
    const opts = getOptions();
    if (opts.uiMode === "batch" && !(body.querySelector("#rnBatchBase")?.value || "").trim()) {
      setStatus(t("ukRnEnterBatchName"), "error");
      return;
    }
    if ((opts.mode === "replace" || opts.mode === "regex") && !opts.pattern.trim()) {
      setStatus(t("ukRnEnterSearchText"), "error");
      return;
    }
    setStatus(t("ukRnPreviewing"));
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
        setStatus(res.error || t("ukRnPreviewFail"), "error");
        return;
      }
      previewItems = res?.ops || res?.items || res?.renames || [];
      const applicable = res?.applicable ?? previewItems.filter((r) => r.changed && !r.skip).length;
      const tableEl = body.querySelector("#rnPreviewTable");
      if (!previewItems.length) {
        tableEl.innerHTML = '<p class="empty-state">' + esc(t("ukRnEmptyFolder")) + '</p>';
        setStatus(t("ukRnFolderEmpty"), "error");
        return;
      }
      if (applicable === 0) {
        tableEl.innerHTML =
          opts.uiMode === "batch"
            ? '<p class="empty-state">' + esc(t("ukRnNoApplicableBatch")) + '</p>'
            : '<p class="empty-state">' + esc(t("ukRnNoApplicableSearch")) + '</p>';
        body.querySelector("#rnApply").disabled = true;
        setStatus(
          opts.uiMode === "batch" ? t("ukRnNoChange") : t("ukRnNoChangeSearch"),
          "error"
        );
        return;
      }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("ukRnColBefore"))}</th><th style="width:20px;text-align:center;"></th><th>${esc(t("ukRnColAfter"))}</th><th>${esc(t("ukRnColNote"))}</th></tr></thead><tbody>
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
            <td class="meta">${esc(trBackend(r.reason || ""))}</td>
          </tr>`;
          })
          .join("")}
      </tbody></table>`;
      body.querySelector("#rnApply").disabled = applicable === 0;
      setStatus(
        t("ukRnPreviewCount", {
          n: applicable,
          extra: previewItems.length > applicable ? t("ukRnPreviewExtra", { unchanged: previewItems.length - applicable }) : "",
          mode: MODES.find((m) => m.id === opts.uiMode)?.label || opts.mode,
        }),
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
    const ok = window.confirm(t("ukRnConfirmRename", { n: toRename.length }));
    if (!ok) return;
    setStatus(t("ukRnRenaming"));
    try {
      const prep = await api.prepare_action("apply_rename", {
        count: toRename.length,
        dry_run: false,
        ops: toRename.map((o) => ({ src: o.src || "", dst: o.dst || "" })).slice(0, 200),
      });
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = await api.apply_rename(toRename, false, prep.token);
      setStatus(
        res?.ok
          ? t("ukRnRenamed", { n: res.renamed || toRename.length })
          : t("commonError", { err: res?.error || "?" }),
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
      setStatus(t("ukRnUndoUnavailable"), "error");
      return;
    }
    if (!window.confirm(t("ukRnConfirmUndo"))) return;
    try {
      const prep = await api.prepare_action("undo_last_rename", {});
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = await api.undo_last_rename(prep.token);
      setStatus(
        res?.ok ? t("ukRnUndone", { n: res.count ?? res.restored ?? "?" }) : res?.error || t("commonFail"),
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
        <button class="btn" id="ibPickFolder">📁 ${esc(t("ukIbPickInbox"))}</button>
        <span id="ibFolderName" class="meta">—</span>
        <button class="btn accent" id="ibPreview" style="margin-left:auto;">👁 ${esc(t("ukRnPreview"))}</button>
        <button class="btn danger" id="ibSort" disabled>📂 ${esc(t("ukIbSort"))}</button>
        <button class="btn ghost" id="ibUndo" disabled>↩ ${esc(t("ukIbUndo"))}</button>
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
        <div class="card"><span class="label">${esc(t("ukIbRulesConfigured"))}</span><span class="value">${esc(String(rules))}</span></div>
        <div class="card"><span class="label">${esc(t("ukIbUndoAvailable"))}</span><span class="value">${canUndo ? esc(t("ukIbYes")) : esc(t("ukIbNo"))}</span></div>`;
      body.querySelector("#ibUndo").disabled = !canUndo;
    } catch (_) {}
  }

  body.querySelector("#ibPickFolder").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    if (!api?.pick_folder) { setStatus(t("commonApiUnavailable"), "error"); return; }
    const r = await api.pick_folder();
    if (r?.ok && r.path) { folderPath = r.path; body.querySelector("#ibFolderName").textContent = folderPath.split(/[/\\]/).pop(); }
  });

  body.querySelector("#ibPreview").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    if (!api?.preview_sort) { setStatus(t("commonApiUnavailable"), "error"); return; }
    if (!folderPath) { setStatus(t("ukIbSelectInbox"), "error"); return; }
    setStatus(t("ukIbPreviewing"));
    try {
      const res = await api.preview_sort(folderPath);
      if (res && res.ok === false) {
        setStatus(res.error || t("ukRnPreviewFail"), "error");
        return;
      }
      previewItems = res?.items || res?.moves || [];
      const skipped = res?.skipped || [];
      const tableEl = body.querySelector("#ibTable");
      if (!previewItems.length) {
        const skipN = skipped.length;
        tableEl.innerHTML = `<p class="empty-state">${esc(t("ukIbEmptySort", {
          extra: skipN ? t("ukIbEmptySortSkipped", { n: skipN }) : t("ukIbEmptySortNoExt"),
        }))}</p>
        <p class="meta" style="margin-top:8px">${esc(t("ukIbEmptySortHint"))}</p>`;
        body.querySelector("#ibSort").disabled = true;
        setStatus(skipN ? t("ukIbNoRule", { n: skipN }) : t("ukIbNothingToMove"), "error");
        return;
      }
      tableEl.innerHTML = `<table class="data"><thead><tr><th>${esc(t("ukIbColFile"))}</th><th>${esc(t("ukIbColFolder"))}</th><th>${esc(t("ukIbColRule"))}</th></tr></thead><tbody>
        ${previewItems.slice(0,60).map(m => `<tr>
          <td class="meta wrap">${esc((m.src||m.name||"").split(/[/\\]/).pop())}</td>
          <td class="meta wrap" style="color:var(--ok,#3dd68c);">${esc(m.dest || m.dst || m.folder || "")}</td>
          <td class="meta">${esc(m.ruleName || m.rule || m.matched_rule || "")}</td>
        </tr>`).join("")}
      </tbody></table>`;
      body.querySelector("#ibSort").disabled = false;
      setStatus(
        t("ukIbPreviewCount", {
          n: previewItems.length,
          extra: skipped.length ? t("ukIbPreviewSkipped", { n: skipped.length }) : "",
        }),
        "ok"
      );
    } catch (e) { setStatus(String(e.message || e), "error"); }
  });

  body.querySelector("#ibSort").addEventListener("click", async () => {
    const api = apiNs("utilkit.inboxsort");
    const apply = api?.sort_inbox || api?.apply_sort;
    if (!apply || !previewItems.length) return;
    if (!window.confirm(t("ukIbConfirmMove", { n: previewItems.length }))) return;
    setStatus(t("ukIbSorting"));
    try {
      const prep = await api.prepare_action("apply_sort", {
        count: previewItems.length,
        dry_run: false,
      });
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = api.sort_inbox
        ? await api.sort_inbox(folderPath, prep.token)
        : await api.apply_sort(previewItems, false, prep.token);
      const moved = res?.moved ?? res?.counts?.moved ?? previewItems.length;
      setStatus(res?.ok ? t("ukIbSorted", { n: moved }) : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
    if (!window.confirm(t("ukIbConfirmUndoSort"))) return;
    setStatus(t("ukIbUndoing"));
    try {
      const prep = await api.prepare_action("undo_last", {});
      if (!prep?.ok || !prep.token) {
        setStatus(t("commonConfirmDeniedErr", { err: prep?.error || "?" }), "error");
        return;
      }
      const res = api.undo_last_sort
        ? await api.undo_last_sort(prep.token)
        : await api.undo_last(prep.token);
      setStatus(res?.ok ? t("ukIbSortCancelled") : t("commonError", { err: res?.error || "?" }), res?.ok ? "ok" : "error");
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
    <p class="meta" style="margin:0 0 8px;">${esc(t("ukSkBlurb"))}</p>
    <div class="toolbar-row">
      <button class="btn ghost" id="skRefresh">🔄 ${esc(t("commonRefresh"))}</button>
    </div>`;

  async function load() {
    const api = apiNs("utilkit.shellkit");
    if (!api) { setStatus(t("commonApiUnavailable"), "error"); return; }
    setStatus(t("commonEllipsis"));
    const grid = body.querySelector("#skCards");
    grid.innerHTML = `
      <div class="card hub-skel" style="height:110px;"></div>
      <div class="card hub-skel" style="height:110px;"></div>`;
    try {
      const res = await api.list_tools();
      const tools = res?.tools || [];
      if (!tools.length) {
        grid.innerHTML = '<p class="empty-state">' + esc(t("ukSkEmpty")) + '</p>';
        setStatus(res?.ok ? "" : (res?.error || t("commonError", { err: "?" })), res?.ok ? "" : "error");
        return;
      }
      grid.innerHTML = tools.map((tool) => `
        <div class="card" style="display:flex;flex-direction:column;gap:8px;min-height:110px;">
          <span class="label">${esc(trBackend(tool.label) || tool.id || "")}</span>
          <span class="meta" style="flex:1;">${esc(trBackend(tool.desc) || "")}</span>
          <button type="button" class="btn accent" data-sk-open="${esc(tool.id || "")}">${esc(t("ukSkOpen"))}</button>
        </div>`).join("");
      grid.querySelectorAll("[data-sk-open]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-sk-open") || "";
          setStatus(t("ukSkOpening"));
          try {
            const r = await api.open_tool(id);
            setStatus(
              r?.ok ? t("ukSkOpened", { id }) : (r?.error || t("ukSkOpenFail")),
              r?.ok ? "ok" : "error"
            );
          } catch (e) { setStatus(String(e), "error"); }
        });
      });
      setStatus(res?.ok ? "" : (res?.error || t("commonError", { err: "?" })), res?.ok ? "" : "error");
    } catch (e) { setStatus(String(e), "error"); }
  }

  body.querySelector("#skRefresh").addEventListener("click", load);
  await load();
}

// ─── main mount ──────────────────────────────────────────────────────────────

export async function mount(root) {
  const { body, setStatus, setSegment, askConfirm } = mountModuleShell(root, {
    title: t("ukTitle"),
    subtitle: t("modUtilKitDesc"),
    segments: SEGMENTS,
    fill: false,
    onSegment: async (id, b) => {
      _stopClipBoardPoll();
      _stopFocusTick();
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
