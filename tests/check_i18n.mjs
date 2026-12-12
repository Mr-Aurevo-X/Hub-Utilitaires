// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Mr-Aurevo-X
//
// FR / EN check: every word the hub shows has a twin in the other language, and this
// check fails the day one goes missing. Both dictionaries hold the same keys, no value is
// empty, and every key the UI asks for (t("…"), data-i18n*="…") exists.
// Run: node tests/check_i18n.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ui = join(root, "ui");
let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error(`FAIL ${msg}`);
};

function objectLiteral(src, marker) {
  const start = src.indexOf(marker);
  if (start < 0) throw new Error(`marker not found: ${marker}`);
  const open = src.indexOf("{", start);
  let depth = 0;
  let quote = null;
  for (let i = open; i < src.length; i += 1) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i += 1;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "{") depth += 1;
    else if (c === "}" && --depth === 0) return vm.runInNewContext(`(${src.slice(open, i + 1)})`);
  }
  throw new Error(`unterminated object: ${marker}`);
}

function compare(name, dict) {
  const fr = Object.keys(dict.fr || {});
  const en = Object.keys(dict.en || {});
  for (const k of fr) if (!(k in dict.en)) fail(`${name}: "${k}" missing in en`);
  for (const k of en) if (!(k in dict.fr)) fail(`${name}: "${k}" missing in fr`);
  for (const lang of ["fr", "en"]) {
    for (const [k, v] of Object.entries(dict[lang] || {})) {
      if (typeof v !== "string" || !v.trim()) fail(`${name}: "${k}" empty in ${lang}`);
    }
  }
  return new Set(fr);
}

const i18nSrc = readFileSync(join(ui, "i18n.js"), "utf8");
const keys = compare("ui/i18n.js", objectLiteral(i18nSrc, "const DICT ="));
const cryptoSrc = readFileSync(join(ui, "support-crypto.js"), "utf8");
compare("support-crypto.js NOTE_LABELS", objectLiteral(cryptoSrc, "const NOTE_LABELS ="));
const cryptoKeys = compare("support-crypto.js I18N", objectLiteral(cryptoSrc, "const I18N ="));

const files = [
  ...readdirSync(ui).filter((f) => /\.(js|html)$/.test(f)).map((f) => join(ui, f)),
  ...readdirSync(join(ui, "modules")).filter((f) => f.endsWith(".js")).map((f) => join(ui, "modules", f)),
];
const used = /\bt\(\s*["']([A-Za-z0-9_]+)["']|data-i18n(?:-placeholder|-title|-aria)?=["']([A-Za-z0-9_]+)["']/g;
for (const file of files) {
  const src = readFileSync(file, "utf8");
  // support-crypto.js translates its modal with its own small dictionary.
  const known = file.endsWith("support-crypto.js") ? cryptoKeys : keys;
  for (const m of src.matchAll(used)) {
    const key = m[1] || m[2];
    if (!known.has(key)) fail(`${file.slice(root.length + 1)}: key "${key}" is not in the dictionaries`);
  }
}

// Backend messages are mapped to keys in i18n.js (BACKEND_EXACT / BACKEND_PREFIX).
for (const table of ["BACKEND_EXACT", "BACKEND_PREFIX"]) {
  const m = i18nSrc.match(new RegExp(`const ${table} = \\{([\\s\\S]*?)\\n\\};`));
  if (!m) {
    fail(`ui/i18n.js: ${table} not found`);
    continue;
  }
  for (const v of m[1].matchAll(/:\s*"([A-Za-z0-9_]+)"/g)) {
    if (!keys.has(v[1])) fail(`ui/i18n.js: ${table} uses "${v[1]}", which is not in the dictionaries`);
  }
}

if (failures) {
  console.error(`${failures} problem(s)`);
  process.exit(1);
}
console.log(`OK: ${keys.size} keys, fr and en match`);
