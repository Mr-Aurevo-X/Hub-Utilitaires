/**
 * Copyright (C) 2026 Mr-Aurevo-X
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
/**
 * Hub-Utilitaires shared JS helpers — native in-hub only (no iframe shim).
 */
import { t, trBackend } from "./i18n.js";

function localizeResult(res) {
  if (res && typeof res === "object" && !Array.isArray(res)) {
    if (typeof res.error === "string") res.error = trBackend(res.error);
    const data = res.data;
    if (data && typeof data === "object" && typeof data.error === "string") data.error = trBackend(data.error);
  }
  return res;
}

/** Wrap a pywebview API namespace so the error messages it returns follow the UI language. */
function localizedApi(obj) {
  if (!obj || typeof obj !== "object") return obj;
  return new Proxy(obj, {
    get(target, prop) {
      const v = target[prop];
      if (typeof v === "function") {
        return (...args) => {
          const r = v.apply(target, args);
          return r && typeof r.then === "function" ? r.then(localizeResult) : localizeResult(r);
        };
      }
      return v && typeof v === "object" ? localizedApi(v) : v;
    },
  });
}

export function apiNs(ns) {
  const a = window.pywebview && window.pywebview.api;
  if (!ns) return localizedApi(a);
  const parts = String(ns).split(".");
  let cur = a;
  for (const p of parts) {
    if (!cur) return null;
    cur = cur[p];
  }
  return localizedApi(cur);
}

export function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function confirmMutator(ns, action, payload, confirmMsg) {
  if (!window.confirm(confirmMsg)) return { ok: false, error: t("beCancelled") };
  const api = apiNs(ns);
  if (!api?.prepare_action) return { ok: false, error: t("beApiUnavailable") };
  const prep = await api.prepare_action(action, payload || {});
  if (!prep || !prep.ok || !prep.token) {
    return { ok: false, error: (prep && prep.error) || t("beConfirmDenied") };
  }
  return { ok: true, token: prep.token };
}
