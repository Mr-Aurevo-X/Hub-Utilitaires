(() => {
  "use strict";

  const SUITE_I18N = {
    fr: {
      tagline: "Mots de passe · phrases",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      title: "PassGen",
      subtitle: "Entropie · lots · phrases mémorisables",
      featuresTitle: "Fonctions",
      features:
        "Générateur crypto-fort : mots de passe, phrases, PIN, hex, pronounceable — 100 % local, rien n’est enregistré.",
      privacy:
        "Mr-Aurevo-X ne collecte aucune donnée. Génération locale via secrets cryptographiques. Aucun historique disque.",
      hostMissing: "Host indisponible",
      ready: "Prêt",
      fail: "Échec",
      loading: "Chargement…",
      btnGenerate: "Générer",
      btnCopy: "Copier",
      btnRegen: "Encore",
      copied: "Copié",
      copyFail: "Copie impossible",
      batchTitle: "Lot",
      modePassword: "Mot de passe",
      modePassphrase: "Phrase",
      modePin: "PIN",
      modeHex: "Hex",
      modePronounceable: "Prononçable",
      length: "Longueur",
      count: "Quantité",
      words: "Mots",
      separator: "Séparateur",
      lower: "Minuscules",
      upper: "Majuscules",
      digits: "Chiffres",
      symbols: "Symboles",
      excludeAmbiguous: "Sans ambigus (0/O/l/1)",
      requireEach: "Au moins 1 de chaque classe",
      capitalize: "Capitaliser",
      includeNumber: "Ajouter un nombre",
      includeSymbol: "Ajouter un symbole",
      extraSymbols: "Symboles custom",
      strength_weak: "Faible",
      strength_fair: "Correct",
      strength_strong: "Fort",
      strength_very_strong: "Très fort",
      strength_ludicrous: "De folie",
      emptyOut: "Généré ici",
      bits: "{n} bits d’entropie",
    },
    en: {
      tagline: "Passwords · passphrases",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      title: "PassGen",
      subtitle: "Entropy · batches · memorable phrases",
      featuresTitle: "Features",
      features:
        "Hardened generator: passwords, passphrases, PIN, hex, pronounceable — 100% local, nothing stored.",
      privacy:
        "Mr-Aurevo-X does not collect your data. Local CSPRNG generation. No on-disk history.",
      hostMissing: "Host unavailable",
      ready: "Ready",
      fail: "Failed",
      loading: "Loading…",
      btnGenerate: "Generate",
      btnCopy: "Copy",
      btnRegen: "Again",
      copied: "Copied",
      copyFail: "Copy failed",
      batchTitle: "Batch",
      modePassword: "Password",
      modePassphrase: "Passphrase",
      modePin: "PIN",
      modeHex: "Hex",
      modePronounceable: "Pronounceable",
      length: "Length",
      count: "Count",
      words: "Words",
      separator: "Separator",
      lower: "Lowercase",
      upper: "Uppercase",
      digits: "Digits",
      symbols: "Symbols",
      excludeAmbiguous: "No ambiguous (0/O/l/1)",
      requireEach: "At least 1 of each class",
      capitalize: "Capitalize",
      includeNumber: "Add a number",
      includeSymbol: "Add a symbol",
      extraSymbols: "Custom symbols",
      strength_weak: "Weak",
      strength_fair: "Fair",
      strength_strong: "Strong",
      strength_very_strong: "Very strong",
      strength_ludicrous: "Ludicrous",
      emptyOut: "Generated here",
      bits: "{n} bits of entropy",
    },
  };

  let suiteLang = "fr";
  const t = (key) => (SUITE_I18N[suiteLang] && SUITE_I18N[suiteLang][key]) || SUITE_I18N.fr[key] || key;

  const MODES = [
    { id: "password", key: "modePassword" },
    { id: "passphrase", key: "modePassphrase" },
    { id: "pin", key: "modePin" },
    { id: "hex", key: "modeHex" },
    { id: "pronounceable", key: "modePronounceable" },
  ];

  const state = {
    mode: "password",
    length: 24,
    count: 1,
    words: 6,
    separator: "-",
    lower: true,
    upper: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: true,
    requireEach: true,
    capitalize: true,
    includeNumber: true,
    includeSymbol: false,
    extraSymbols: "",
    current: "",
    items: [],
  };

  const el = {
    meta: document.getElementById("meta"),
    status: document.getElementById("status"),
    modeTabs: document.getElementById("modeTabs"),
    pwDisplay: document.getElementById("pwDisplay"),
    strengthFill: document.getElementById("strengthFill"),
    strengthLabel: document.getElementById("strengthLabel"),
    entropyLabel: document.getElementById("entropyLabel"),
    controls: document.getElementById("controls"),
    batchPanel: document.getElementById("batchPanel"),
    batchList: document.getElementById("batchList"),
    btnGenerate: document.getElementById("btnGenerate"),
    btnCopy: document.getElementById("btnCopy"),
    btnRegen: document.getElementById("btnRegen"),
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

  async function bootSuite(api) {
    const suite = window.MrAurevoXSuite;
    if (!suite) {
      if (api && api.get_suite_settings) {
        try {
          const s = await api.get_suite_settings();
          if (s && s.accent) applyAccent(s.accent);
          if (s && s.language === "en") suiteLang = "en";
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

  function apiReady() {
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      window.addEventListener("pywebviewready", () => resolve(window.pywebview.api), { once: true });
      setTimeout(() => resolve(window.pywebview && window.pywebview.api), 2500);
    });
  }

  function setStatus(msg) {
    el.status.textContent = msg || "";
  }

  function paintStrength(strength, bits) {
    el.strengthFill.className = strength || "";
    el.strengthLabel.textContent = t("strength_" + (strength || "weak"));
    el.entropyLabel.textContent = t("bits").replace("{n}", String(bits ?? "—"));
  }

  function renderModes() {
    el.modeTabs.innerHTML = "";
    MODES.forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mode-tab" + (state.mode === m.id ? " active" : "");
      btn.textContent = t(m.key);
      btn.addEventListener("click", () => {
        state.mode = m.id;
        if (m.id === "pin") state.length = Math.min(Math.max(state.length, 4), 12);
        if (m.id === "hex" && state.length % 2) state.length += 1;
        if (m.id === "password") state.length = Math.max(state.length, 16);
        renderModes();
        renderControls();
        generate();
      });
      el.modeTabs.appendChild(btn);
    });
  }

  function numField(id, label, value, min, max, onChange) {
    const wrap = document.createElement("label");
    wrap.className = "field";
    wrap.innerHTML = `<span>${label} <strong class="range-val" id="${id}Val">${value}</strong></span>
      <input type="range" id="${id}" min="${min}" max="${max}" value="${value}" />`;
    wrap.querySelector("input").addEventListener("input", (e) => {
      const v = +e.target.value;
      wrap.querySelector(".range-val").textContent = String(v);
      onChange(v);
    });
    return wrap;
  }

  function checkField(id, label, checked, onChange) {
    const wrap = document.createElement("label");
    wrap.className = "check";
    wrap.innerHTML = `<input type="checkbox" id="${id}" ${checked ? "checked" : ""} /> <span>${label}</span>`;
    wrap.querySelector("input").addEventListener("change", (e) => onChange(!!e.target.checked));
    return wrap;
  }

  function renderControls() {
    el.controls.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "grid";

    if (state.mode === "passphrase") {
      grid.appendChild(numField("words", t("words"), state.words, 3, 12, (v) => (state.words = v)));
      grid.appendChild(numField("count", t("count"), state.count, 1, 20, (v) => (state.count = v)));
      const sep = document.createElement("label");
      sep.className = "field";
      const sepSpan = document.createElement("span");
      sepSpan.textContent = t("separator");
      const sepInput = document.createElement("input");
      sepInput.type = "text";
      sepInput.id = "sep";
      sepInput.maxLength = 3;
      sepInput.value = state.separator;
      sepInput.addEventListener("input", (e) => {
        state.separator = e.target.value || "-";
      });
      sep.appendChild(sepSpan);
      sep.appendChild(sepInput);
      grid.appendChild(sep);
      el.controls.appendChild(grid);
      const checks = document.createElement("div");
      checks.className = "grid";
      checks.appendChild(checkField("cap", t("capitalize"), state.capitalize, (v) => (state.capitalize = v)));
      checks.appendChild(checkField("num", t("includeNumber"), state.includeNumber, (v) => (state.includeNumber = v)));
      checks.appendChild(checkField("sym", t("includeSymbol"), state.includeSymbol, (v) => (state.includeSymbol = v)));
      el.controls.appendChild(checks);
      return;
    }

    const maxLen = state.mode === "pin" ? 12 : state.mode === "hex" ? 128 : 128;
    const minLen = state.mode === "pin" ? 4 : state.mode === "hex" ? 8 : 6;
    grid.appendChild(numField("length", t("length"), state.length, minLen, maxLen, (v) => (state.length = v)));
    grid.appendChild(numField("count", t("count"), state.count, 1, 30, (v) => (state.count = v)));
    el.controls.appendChild(grid);

    if (state.mode === "password") {
      const checks = document.createElement("div");
      checks.className = "grid";
      checks.appendChild(checkField("lower", t("lower"), state.lower, (v) => (state.lower = v)));
      checks.appendChild(checkField("upper", t("upper"), state.upper, (v) => (state.upper = v)));
      checks.appendChild(checkField("digits", t("digits"), state.digits, (v) => (state.digits = v)));
      checks.appendChild(checkField("symbols", t("symbols"), state.symbols, (v) => (state.symbols = v)));
      checks.appendChild(
        checkField("ambig", t("excludeAmbiguous"), state.excludeAmbiguous, (v) => (state.excludeAmbiguous = v))
      );
      checks.appendChild(checkField("req", t("requireEach"), state.requireEach, (v) => (state.requireEach = v)));
      el.controls.appendChild(checks);
      const extra = document.createElement("label");
      extra.className = "field";
      const extraSpan = document.createElement("span");
      extraSpan.textContent = t("extraSymbols");
      const extraInput = document.createElement("input");
      extraInput.type = "text";
      extraInput.id = "extra";
      extraInput.value = state.extraSymbols;
      extraInput.placeholder = "!@#$…";
      extraInput.addEventListener("input", (e) => {
        state.extraSymbols = e.target.value;
      });
      extra.appendChild(extraSpan);
      extra.appendChild(extraInput);
      el.controls.appendChild(extra);
    }
  }

  function renderBatch(items) {
    if (!items || items.length <= 1) {
      el.batchPanel.hidden = true;
      el.batchList.innerHTML = "";
      return;
    }
    el.batchPanel.hidden = false;
    el.batchList.innerHTML = "";
    items.forEach((it, idx) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.textContent = it.password || "";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = t("btnCopy");
      btn.addEventListener("click", () => copyOne(it.password));
      li.appendChild(span);
      li.appendChild(btn);
      if (idx === 0) li.style.borderColor = "var(--accent)";
      el.batchList.appendChild(li);
    });
  }

  async function generate() {
    const api = await apiReady();
    if (!api || !api.generate) {
      setStatus(t("hostMissing"));
      return;
    }
    setStatus(t("loading"));
    try {
      const res = await api.generate(
        state.mode,
        state.length,
        state.count,
        state.lower,
        state.upper,
        state.digits,
        state.symbols,
        state.excludeAmbiguous,
        state.requireEach,
        state.extraSymbols,
        state.words,
        state.separator,
        state.capitalize,
        state.includeNumber,
        state.includeSymbol
      );
      if (!res || !res.ok) {
        setStatus((res && res.error) || t("fail"));
        return;
      }
      state.items = res.items || [];
      state.current = res.password || (state.items[0] && state.items[0].password) || "";
      el.pwDisplay.textContent = state.current || t("emptyOut");
      paintStrength(res.strength || (state.items[0] && state.items[0].strength), res.entropyBits);
      renderBatch(state.items);
      setStatus(t("ready"));
    } catch (e) {
      setStatus(String(e.message || e));
    }
  }

  async function copyOne(text) {
    const api = await apiReady();
    if (!text) return;
    try {
      if (api && api.copy_text) {
        const res = await api.copy_text(text);
        if (res && res.ok) {
          setStatus(t("copied"));
          return;
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setStatus(t("copied"));
        return;
      }
      setStatus(t("copyFail"));
    } catch (_) {
      setStatus(t("copyFail"));
    }
  }

  el.btnGenerate.addEventListener("click", generate);
  el.btnRegen.addEventListener("click", generate);
  el.btnCopy.addEventListener("click", () => copyOne(state.current));
  el.pwDisplay.addEventListener("dblclick", () => copyOne(state.current));

  (async () => {
    const api = await apiReady();
    await bootSuite(api);
    el.btnGenerate.textContent = t("btnGenerate");
    el.btnCopy.textContent = t("btnCopy");
    el.btnRegen.textContent = t("btnRegen");
    renderModes();
    renderControls();
    await generate();
  })();
})();
