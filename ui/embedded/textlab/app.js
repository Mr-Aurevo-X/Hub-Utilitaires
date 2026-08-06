(function () {
  "use strict";
  const SUITE_I18N = {
    fr: {
      tagline: "Texte · lab",
      featuresTitle: "Fonctions",
      features: "Diff, JSON, regex et codecs.",
      privacy: "Mr-Aurevo-X ne collecte aucune donnée. Outils locaux uniquement.",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "TextLab",
      subtitle: "L'Atelier Windows — outils texte locaux",
      tabDiff: "Diff",
      tabJson: "JSON",
      tabRegex: "Regex",
      tabCodecs: "Codecs",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      fail: "Échec",
      aLabel: "Texte A",
      bLabel: "Texte B",
      btnDiff: "Comparer",
      ratioMeta: "Similarité {ratio}",
      emptyDiff: "Aucun écart",
      inputLabel: "JSON",
      btnPretty: "Pretty",
      btnMinify: "Minify",
      btnValidate: "Valider",
      validOk: "JSON valide",
      validBad: "JSON invalide",
      needInput: "Entrée requise",
      patLabel: "Pattern",
      flagsLabel: "Flags",
      btnTest: "Tester",
      textLabel: "Texte",
      thMatch: "Match",
      metaCount: "{n} correspondance(s)",
      empty: "Aucune correspondance",
      needPattern: "Pattern requis",
      btnEnc: "Encoder",
      btnDec: "Décoder",
      btnUuid4: "UUID v4",
      btnUuid1: "UUID v1",
      base64Title: "Base64",
      uuidTitle: "UUID",
    },
    en: {
      tagline: "Text · lab",
      featuresTitle: "Features",
      features: "Diff, JSON, regex and codecs.",
      privacy: "Mr-Aurevo-X does not collect your data. Local tools only.",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "TextLab",
      subtitle: "L'Atelier Windows — local text tools",
      tabDiff: "Diff",
      tabJson: "JSON",
      tabRegex: "Regex",
      tabCodecs: "Codecs",
      hostMissing: "Host unavailable",
      ready: "Ready",
      fail: "Failed",
      aLabel: "Text A",
      bLabel: "Text B",
      btnDiff: "Compare",
      ratioMeta: "Similarity {ratio}",
      emptyDiff: "No differences",
      inputLabel: "JSON",
      btnPretty: "Pretty",
      btnMinify: "Minify",
      btnValidate: "Validate",
      validOk: "Valid JSON",
      validBad: "Invalid JSON",
      needInput: "Input required",
      patLabel: "Pattern",
      flagsLabel: "Flags",
      btnTest: "Test",
      textLabel: "Text",
      thMatch: "Match",
      metaCount: "{n} match(es)",
      empty: "No matches",
      needPattern: "Pattern required",
      btnEnc: "Encode",
      btnDec: "Decode",
      btnUuid4: "UUID v4",
      btnUuid1: "UUID v1",
      base64Title: "Base64",
      uuidTitle: "UUID",
    },
  };

  let lang = "fr";
  let booted = false;
  const t = (k) => (SUITE_I18N[lang] && SUITE_I18N[lang][k]) || SUITE_I18N.fr[k] || k;

  function api() {
    return window.pywebview && window.pywebview.api;
  }

  function apiReady() {
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      window.addEventListener("pywebviewready", () => resolve(window.pywebview && window.pywebview.api), { once: true });
      setTimeout(() => resolve(window.pywebview && window.pywebview.api), 3000);
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setStatus(msg, ok) {
    const el = document.getElementById("status");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("ok", ok === true);
    el.classList.toggle("error", ok === false);
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (SUITE_I18N.fr[k]) el.textContent = t(k);
    });
  }

  async function bootSuite(a) {
    const suite = window.MrAurevoXSuite;
    if (suite) {
      const s = await suite.loadSuiteSettings(a);
      lang = s.language === "en" ? "en" : "fr";
      suite.applyAccent(s.accent);
      if (suite.applyTheme) suite.applyTheme(s.theme);
      suite.applyI18n(lang, SUITE_I18N);
    } else if (a && a.get_suite_settings) {
      try {
        const s = await a.get_suite_settings();
        if (s && s.language === "en") lang = "en";
      } catch (_) {}
    }
    applyI18n();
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

  function wireDiff() {
    const btn = document.getElementById("btnDiff");
    if (!btn) return;
    btn.addEventListener("click", async () => {
      const a = api();
      if (!a || !a.diff_texts) { setStatus(t("hostMissing"), false); return; }
      const res = await a.diff_texts(
        document.getElementById("textA").value,
        document.getElementById("textB").value
      );
      if (!res || !res.ok) { setStatus((res && res.error) || t("fail"), false); return; }
      document.getElementById("diffOut").textContent = res.diff || t("emptyDiff");
      document.getElementById("diffMeta").textContent = t("ratioMeta").replace("{ratio}", String(res.ratio));
      setStatus(t("ready"), true);
    });
  }

  function wireJson() {
    async function run(kind) {
      const a = api();
      if (!a) { setStatus(t("hostMissing"), false); return; }
      const input = document.getElementById("jsonInput");
      const out = document.getElementById("jsonOut");
      if (!(input.value || "").trim()) { setStatus(t("needInput"), false); return; }
      let res;
      if (kind === "pretty") res = await a.pretty(input.value);
      else if (kind === "minify") res = await a.minify(input.value);
      else res = await a.validate(input.value);
      if (kind === "validate") {
        out.textContent = res && res.valid ? t("validOk") : ((res && res.error) || t("validBad"));
      } else if (res && res.ok) {
        input.value = res.text || "";
        out.textContent = res.text || "";
      } else {
        out.textContent = (res && res.error) || t("fail");
      }
      setStatus(res && (res.ok || res.valid) ? t("ready") : ((res && res.error) || t("fail")), !!(res && (res.ok || res.valid)));
    }
    document.getElementById("btnPretty").addEventListener("click", () => run("pretty"));
    document.getElementById("btnMinify").addEventListener("click", () => run("minify"));
    document.getElementById("btnValidate").addEventListener("click", () => run("validate"));
  }

  function wireRegex() {
    document.getElementById("btnTest").addEventListener("click", async () => {
      const a = api();
      if (!a || !a.test_regex) { setStatus(t("hostMissing"), false); return; }
      const pattern = document.getElementById("pattern").value;
      if (!(pattern || "").trim()) { setStatus(t("needPattern"), false); return; }
      const res = await a.test_regex(pattern, document.getElementById("regexText").value, document.getElementById("flags").value);
      const body = document.getElementById("regexBody");
      const meta = document.getElementById("regexMeta");
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("fail"), false);
        body.innerHTML = "";
        meta.textContent = t("empty");
        return;
      }
      const matches = res.matches || [];
      body.innerHTML = matches.length
        ? matches.map((m, i) => `<tr><td>${i + 1}</td><td class="wrap">${escapeHtml(m.match || "")}</td><td>${m.start}</td><td>${m.end}</td></tr>`).join("")
        : `<tr><td colspan="4">${escapeHtml(t("empty"))}</td></tr>`;
      meta.textContent = t("metaCount").replace("{n}", String(matches.length));
      setStatus(t("ready"), true);
    });
  }

  function wireCodecs() {
    document.getElementById("btnEnc").addEventListener("click", async () => {
      const a = api();
      if (!a) { setStatus(t("hostMissing"), false); return; }
      const input = document.getElementById("codecInput");
      if (!(input.value || "").trim()) { setStatus(t("needInput"), false); return; }
      const res = await a.b64_encode(input.value);
      document.getElementById("codecOut").textContent = (res && (res.text || res.error)) || "";
      setStatus(res && res.ok ? t("ready") : ((res && res.error) || t("fail")), !!(res && res.ok));
    });
    document.getElementById("btnDec").addEventListener("click", async () => {
      const a = api();
      if (!a) { setStatus(t("hostMissing"), false); return; }
      const input = document.getElementById("codecInput");
      if (!(input.value || "").trim()) { setStatus(t("needInput"), false); return; }
      const res = await a.b64_decode(input.value);
      document.getElementById("codecOut").textContent = (res && (res.text || res.error)) || "";
      setStatus(res && res.ok ? t("ready") : ((res && res.error) || t("fail")), !!(res && res.ok));
    });
    async function uuid(v) {
      const a = api();
      if (!a) { setStatus(t("hostMissing"), false); return; }
      const res = await a.new_uuid(v);
      document.getElementById("uuidBox").textContent = (res && res.uuid) || ((res && res.error) || t("fail"));
      setStatus(res && res.ok ? t("ready") : ((res && res.error) || t("fail")), !!(res && res.ok));
    }
    document.getElementById("btnUuid4").addEventListener("click", () => uuid(4));
    document.getElementById("btnUuid1").addEventListener("click", () => uuid(1));
  }

  async function boot() {
    if (booted) return;
    booted = true;
    try {
      const a = await apiReady();
      await bootSuite(a);
      wireTabs();
      wireDiff();
      wireJson();
      wireRegex();
      wireCodecs();
      setStatus(t("ready"), true);
    } catch (e) {
      setStatus(String(e.message || e), false);
    }
  }

  window.addEventListener("pywebviewready", boot);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
