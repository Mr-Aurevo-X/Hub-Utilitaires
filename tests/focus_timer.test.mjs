// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Mr-Aurevo-X
//
// FocusBlock countdown. Run: node --test tests/focus_timer.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createFocusTimer, formatTime } from "../ui/modules/focus_timer.js";

function setup() {
  const clock = { ms: 1_000_000 };
  const timer = createFocusTimer(() => clock.ms);
  return { timer, wait: (sec) => { clock.ms += sec * 1000; } };
}

test("the saved durations set both countdowns", () => {
  const { timer } = setup();
  timer.loadSaved(40, 10);
  assert.equal(timer.state().secondsLeft, 2400);
  timer.setMode("break");
  assert.equal(timer.state().secondsLeft, 600);
});

test("start, pause, resume and reset", () => {
  const { timer, wait } = setup();
  timer.startPause();
  wait(60);
  assert.equal(timer.state().secondsLeft, 1440);
  timer.startPause();
  wait(300);
  assert.equal(timer.state().phase, "paused");
  assert.equal(timer.state().secondsLeft, 1440);
  timer.startPause();
  wait(40);
  assert.equal(timer.state().secondsLeft, 1400);
  timer.reset();
  assert.equal(timer.state().phase, "idle");
  assert.equal(timer.state().secondsLeft, 1500);
});

test("it ends on time even when nothing was displayed, then starts again in full", () => {
  const { timer, wait } = setup();
  timer.startPause();
  wait(9999);
  assert.equal(timer.state().phase, "done");
  assert.equal(timer.state().secondsLeft, 0);
  assert.equal(timer.state().mode, "work");
  timer.startPause();
  assert.equal(timer.state().phase, "running");
  assert.equal(timer.state().secondsLeft, 1500);
});

test("a new duration does not disturb a started countdown", () => {
  const { timer, wait } = setup();
  timer.startPause();
  wait(60);
  timer.setMinutes("work", 50);
  assert.equal(timer.state().secondsLeft, 1440);
  timer.reset();
  assert.equal(timer.state().secondsLeft, 3000);
});

test("reading the saved durations again keeps what was typed", () => {
  const { timer } = setup();
  timer.setMinutes("work", 50);
  timer.loadSaved(25, 7);
  assert.deepEqual(timer.state().minutes, { work: 50, break: 7 });
});

test("durations stay within the limits of the saved settings", () => {
  const { timer } = setup();
  timer.setMinutes("work", "999");
  timer.setMinutes("break", "0");
  assert.deepEqual(timer.state().minutes, { work: 180, break: 1 });
  timer.setMinutes("work", "");
  assert.equal(timer.state().minutes.work, 25);
});

test("time display", () => {
  assert.equal(formatTime(1500), "25:00");
  assert.equal(formatTime(61), "01:01");
  assert.equal(formatTime(10800), "180:00");
});
