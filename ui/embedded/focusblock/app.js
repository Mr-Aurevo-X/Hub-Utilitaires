/* FocusBlock — app logic (timer = pure JS, config/block = host API) */
"use strict";

const I18N = {
  fr: {
    tagline: "pomodoro · blocage",
    featTitle: "Fonctions",
    featDesc: "Minuteur Pomodoro + blocage soft des sites via le fichier hosts Windows.",
    copyright: "© 2026 Mr-Aurevo-X",
    blockOff: "Blocage désactivé",
    blockOn: "Blocage actif",
    timerIdle: "Minuteur inactif",
    timerRunning: "Minuteur en cours",
    timerPaused: "Minuteur en pause",
    modeWork: "Travail",
    modeBreak: "Pause",
    labelWork: "Travail (min)",
    labelBreak: "Pause (min)",
    btnSaveConfig: "Enregistrer",
    domainsTitle: "Domaines à bloquer",
    domainsHint: "Un domaine par ligne (ex : youtube.com)",
    phDomains: "youtube.com\ntwitter.com\nreddit.com",
    btnEnable: "Activer le blocage",
    btnDisable: "Désactiver",
    btnFlushDns: "Flush DNS",
    btnStart: "Démarrer",
    btnPause: "Pause",
    btnReset: "Réinitialiser",
    savedConfig: "Configuration enregistrée",
    blockEnabled: "Blocage activé",
    blockDisabled: "Blocage désactivé",
    flushed: "DNS vidé",
    errAdmin: "Droits administrateur requis. Relancez FocusBlock en tant qu’administrateur.",
    errWrite: "Erreur écriture hosts",
    errNoDomains: "Aucun domaine à bloquer",
    confirmSave: "Enregistrer la configuration FocusBlock ?",
    confirmEnable: "Activer le blocage hosts pour ces domaines ?",
    confirmDisable: "Désactiver le blocage et retirer les entrées FocusBlock du fichier hosts ?",
    timerDone: "Terminé ! Changez de mode.",
    privacy: "Mr-Aurevo-X ne collecte aucune donnée. Hosts modifié localement, config dans %LOCALAPPDATA%\\Mr-Aurevo-X\\FocusBlock\\.",
  },
  en: {
    tagline: "pomodoro · blocking",
    featTitle: "Features",
    featDesc: "Pomodoro timer + soft site blocking via the Windows hosts file.",
    copyright: "© 2026 Mr-Aurevo-X",
    blockOff: "Blocking disabled",
    blockOn: "Blocking active",
    timerIdle: "Timer idle",
    timerRunning: "Timer running",
    timerPaused: "Timer paused",
    modeWork: "Work",
    modeBreak: "Break",
    labelWork: "Work (min)",
    labelBreak: "Break (min)",
    btnSaveConfig: "Save",
    domainsTitle: "Domains to block",
    domainsHint: "One domain per line (e.g. youtube.com)",
    phDomains: "youtube.com\ntwitter.com\nreddit.com",
    btnEnable: "Enable blocking",
    btnDisable: "Disable",
    btnFlushDns: "Flush DNS",
    btnStart: "Start",
    btnPause: "Pause",
    btnReset: "Reset",
    savedConfig: "Configuration saved",
    blockEnabled: "Blocking enabled",
    blockDisabled: "Blocking disabled",
    flushed: "DNS flushed",
    errAdmin: "Administrator rights required. Restart FocusBlock as administrator.",
    errWrite: "Hosts file write error",
    errNoDomains: "No domains to block",
    confirmSave: "Save FocusBlock configuration?",
    confirmEnable: "Enable hosts blocking for these domains?",
    confirmDisable: "Disable blocking and remove FocusBlock entries from the hosts file?",
    timerDone: "Done! Switch mode.",
    privacy: "Mr-Aurevo-X does not collect your data. Hosts modified locally, config in %LOCALAPPDATA%\\Mr-Aurevo-X\\FocusBlock\\.",
  },
};

const RING_CIRC = 327; // 2 * π * 52

let lang = "fr";
let isAdmin = false;
let isBlocked = false;

// Timer state (pure JS)
let timerMode = "work"; // "work" | "break"
let timerTotalSec = 25 * 60;
let timerRemSec = 25 * 60;
let timerRunning = false;
let timerInterval = null;
let workMin = 25;
let breakMin = 5;

let statusTimer = null;

const $ = (id) => document.getElementById(id);

function t(key) {
  return (I18N[lang] || I18N.fr)[key] || key;
}

function setStatus(msg, type = "", duration = 3500) {
  const el = $("status");
  if (!el) return;
  el.textContent = msg;
  el.className = "status " + type;
  clearTimeout(statusTimer);
  if (duration > 0) statusTimer = setTimeout(() => { el.textContent = ""; el.className = "status"; }, duration);
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function updateTimerUI() {
  const display = $("timerDisplay");
  const ring = $("ringProgress");
  const btnStart = $("btnStart");
  const timerDot = $("timerDot");
  const timerLbl = $("timerStatusLabel");

  if (display) display.textContent = formatTime(timerRemSec);

  if (ring) {
    const pct = timerTotalSec > 0 ? timerRemSec / timerTotalSec : 1;
    ring.style.strokeDashoffset = String(RING_CIRC * (1 - pct));
    ring.className = "ring-progress" + (timerMode === "break" ? " break" : "");
  }

  if (btnStart) {
    btnStart.textContent = timerRunning ? t("btnPause") : t("btnStart");
    btnStart.className = "btn timer-btn " + (timerRunning ? "" : "accent");
  }

  if (timerDot) {
    timerDot.className = "status-dot timer-dot" + (timerRunning ? " running" : "");
  }
  if (timerLbl) {
    timerLbl.textContent = timerRunning ? t("timerRunning") : (timerRemSec < timerTotalSec ? t("timerPaused") : t("timerIdle"));
  }
}

function setMode(mode) {
  timerMode = mode;
  timerRunning = false;
  clearInterval(timerInterval);
  const mins = mode === "work" ? workMin : breakMin;
  timerTotalSec = mins * 60;
  timerRemSec = timerTotalSec;

  $("tabWork").classList.toggle("active", mode === "work");
  $("tabBreak").classList.toggle("active", mode === "break");

  updateTimerUI();
}

function startPause() {
  if (timerRemSec <= 0) {
    setMode(timerMode);
    return;
  }
  timerRunning = !timerRunning;
  if (timerRunning) {
    timerInterval = setInterval(() => {
      timerRemSec = Math.max(0, timerRemSec - 1);
      updateTimerUI();
      if (timerRemSec <= 0) {
        timerRunning = false;
        clearInterval(timerInterval);
        updateTimerUI();
        setStatus(t("timerDone"), "ok", 8000);
      }
    }, 1000);
  } else {
    clearInterval(timerInterval);
  }
  updateTimerUI();
}

function resetTimer() {
  timerRunning = false;
  clearInterval(timerInterval);
  timerRemSec = timerTotalSec;
  updateTimerUI();
}

function updateBlockUI() {
  const dot = $("blockDot");
  const lbl = $("blockStatusLabel");

  if (dot) dot.className = "status-dot" + (isBlocked ? " blocked" : "");
  if (lbl) lbl.textContent = isBlocked ? t("blockOn") : t("blockOff");
}

async function loadState() {
  try {
    const res = await pywebview.api.get_state();
    if (res.ok) {
      isAdmin = !!res.admin;
      isBlocked = !!res.blocked;
      workMin = res.workMin || 25;
      breakMin = res.breakMin || 5;
      const domains = res.domains || [];

      $("inpWork").value = workMin;
      $("inpBreak").value = breakMin;
      $("domainsArea").value = domains.join("\n");

      if (!timerRunning) {
        timerTotalSec = workMin * 60;
        timerRemSec = timerTotalSec;
        updateTimerUI();
      }
      updateBlockUI();
    }
  } catch (e) {
    setStatus(String(e), "error");
  }
}

async function prepareHostsAction(action, payload) {
  const prep = await pywebview.api.prepare_hosts_action(action, payload || {});
  if (!prep || !prep.ok || !prep.token) {
    throw new Error((prep && prep.error) || "prepare_hosts_action failed");
  }
  return prep.token;
}

async function saveConfig() {
  if (!window.confirm(t("confirmSave"))) return;
  const wm = parseInt($("inpWork").value) || 25;
  const bm = parseInt($("inpBreak").value) || 5;
  const domainsRaw = $("domainsArea").value || "";
  const domains = domainsRaw.split("\n").map((d) => d.trim()).filter(Boolean);

  workMin = wm;
  breakMin = bm;

  try {
    const payload = { workMin: wm, breakMin: bm, domains };
    const token = await prepareHostsAction("set_config", payload);
    const res = await pywebview.api.set_config(wm, bm, domains, token);
    if (res.ok) {
      setStatus(t("savedConfig"), "ok");
      if (!timerRunning) {
        const mins = timerMode === "work" ? wm : bm;
        timerTotalSec = mins * 60;
        timerRemSec = timerTotalSec;
        updateTimerUI();
      }
    } else {
      setStatus(res.error || "Erreur", "error");
    }
  } catch (e) {
    setStatus(String(e), "error");
  }
}

async function enableBlock() {
  const domainsRaw = $("domainsArea").value || "";
  const domains = domainsRaw.split("\n").map((d) => d.trim()).filter(Boolean);
  if (domains.length === 0) {
    setStatus(t("errNoDomains"), "error");
    return;
  }
  if (!window.confirm(t("confirmEnable"))) return;
  try {
    const wm = parseInt($("inpWork").value) || 25;
    const bm = parseInt($("inpBreak").value) || 5;
    const cfgPayload = { workMin: wm, breakMin: bm, domains };
    const cfgToken = await prepareHostsAction("set_config", cfgPayload);
    await pywebview.api.set_config(wm, bm, domains, cfgToken);
    const token = await prepareHostsAction("enable_block", {});
    const res = await pywebview.api.enable_block(token);
    if (res.ok) {
      isBlocked = true;
      updateBlockUI();
      setStatus(t("blockEnabled"), "ok");
    } else if (res.needsAdmin) {
      setStatus(t("errAdmin"), "warn");
    } else {
      setStatus(res.error || t("errWrite"), "error");
    }
  } catch (e) {
    setStatus(String(e), "error");
  }
}

async function disableBlock() {
  if (!window.confirm(t("confirmDisable"))) return;
  try {
    const token = await prepareHostsAction("disable_block", {});
    const res = await pywebview.api.disable_block(token);
    if (res.ok) {
      isBlocked = false;
      updateBlockUI();
      setStatus(t("blockDisabled"), "ok");
    } else if (res.needsAdmin) {
      setStatus(t("errAdmin"), "warn");
    } else {
      setStatus(res.error || t("errWrite"), "error");
    }
  } catch (e) {
    setStatus(String(e), "error");
  }
}

async function flushDns() {
  try {
    const res = await pywebview.api.flush_dns();
    setStatus(res.ok ? t("flushed") + (res.output ? " — " + res.output : "") : res.error || "Erreur", res.ok ? "ok" : "error", 5000);
  } catch (e) {
    setStatus(String(e), "error");
  }
}

async function boot() {
  try {
    const settings = await MrAurevoXSuite.loadSuiteSettings(
      typeof pywebview !== "undefined" ? pywebview.api : null
    );
    lang = settings.language || "fr";
    MrAurevoXSuite.applyAccent(settings.accent);
    MrAurevoXSuite.applyI18n(lang, I18N);
  } catch (_) {}

  await loadState();

  $("btnStart").addEventListener("click", startPause);
  $("btnReset").addEventListener("click", resetTimer);
  $("tabWork").addEventListener("click", () => setMode("work"));
  $("tabBreak").addEventListener("click", () => setMode("break"));
  $("btnSaveConfig").addEventListener("click", saveConfig);
  $("btnEnable").addEventListener("click", enableBlock);
  $("btnDisable").addEventListener("click", disableBlock);
  $("btnFlushDns").addEventListener("click", flushDns);

  $("inpWork").addEventListener("change", () => {
    workMin = parseInt($("inpWork").value) || 25;
    if (timerMode === "work" && !timerRunning) {
      timerTotalSec = workMin * 60;
      timerRemSec = timerTotalSec;
      updateTimerUI();
    }
  });
  $("inpBreak").addEventListener("change", () => {
    breakMin = parseInt($("inpBreak").value) || 5;
    if (timerMode === "break" && !timerRunning) {
      timerTotalSec = breakMin * 60;
      timerRemSec = timerTotalSec;
      updateTimerUI();
    }
  });
}

if (typeof pywebview !== "undefined") {
  window.addEventListener("pywebviewready", boot);
} else {
  window.addEventListener("DOMContentLoaded", boot);
}
