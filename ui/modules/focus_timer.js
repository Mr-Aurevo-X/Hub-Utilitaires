/**
 * Copyright (C) 2026 Mr-Aurevo-X
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
/**
 * FocusBlock countdown (work / break). On screen only: it never touches site blocking.
 * It counts from a deadline, not from ticks, so it stays right when the page is slowed
 * down in the background or when another tool is shown meanwhile.
 */
const LIMITS = { work: { max: 180, fallback: 25 }, break: { max: 60, fallback: 5 } };

function clampMinutes(mode, value) {
  const { max, fallback } = LIMITS[mode];
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(max, n)) : fallback;
}

export function formatTime(sec) {
  return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
}

export function createFocusTimer(now = Date.now) {
  const minutes = { work: LIMITS.work.fallback, break: LIMITS.break.fallback };
  const edited = { work: false, break: false };
  let mode = "work";
  let phase = "idle"; // idle | running | paused | done
  let totalMs = minutes.work * 60000;
  let leftMs = totalMs;
  let deadline = 0;

  function sync() {
    if (phase !== "running") return;
    leftMs = Math.max(0, Math.min(totalMs, deadline - now()));
    if (leftMs === 0) phase = "done";
  }

  function reset() {
    phase = "idle";
    totalMs = leftMs = minutes[mode] * 60000;
  }

  function applyMinutes(which, value) {
    minutes[which] = clampMinutes(which, value);
    /* A countdown already started keeps its length; the new one applies from the next reset. */
    if (which === mode && phase === "idle") reset();
  }

  return {
    state() {
      sync();
      return {
        mode,
        phase,
        secondsLeft: Math.ceil(leftMs / 1000),
        ratio: leftMs / totalMs,
        minutes: { ...minutes },
      };
    },
    setMode(next) {
      mode = next === "break" ? "break" : "work";
      reset();
    },
    startPause() {
      sync();
      if (phase === "running") {
        phase = "paused";
        return;
      }
      if (phase === "done") reset();
      deadline = now() + leftMs;
      phase = "running";
    },
    reset,
    setMinutes(which, value) {
      edited[which] = true;
      applyMinutes(which, value);
    },
    /** Durations read from disk: they do not replace what was typed since the app started. */
    loadSaved(work, brk) {
      if (!edited.work) applyMinutes("work", work);
      if (!edited.break) applyMinutes("break", brk);
    },
  };
}
