(function () {
  "use strict";

  const I18N = {
    fr: {
      tagline: "Pipette image / écran",
      features: "Prélevez une couleur à l’écran. L’historique reste local.",
      pick: "Pipette écran",
      picking: "Cliquez un pixel…",
      copy: "Copier HEX",
      copied: "HEX copié",
      title: "Couleur",
      meta: "Cliquez « Pipette écran », puis un pixel. Échap pour annuler.",
      copyright: "© 2026 Mr-Aurevo-X · local · CGU dans Atelier",
      cancelled: "Annulé",
      hostMissing: "Host indisponible",
      ready: "Prêt",
    },
    en: {
      tagline: "Image / screen eyedropper",
      features: "Pick a screen color. History stays local.",
      pick: "Screen eyedropper",
      picking: "Click a pixel…",
      copy: "Copy HEX",
      copied: "HEX copied",
      title: "Color",
      meta: "Click Screen eyedropper, then a pixel. Esc to cancel.",
      copyright: "© 2026 Mr-Aurevo-X · local · Terms in Atelier",
      cancelled: "Cancelled",
      hostMissing: "Host unavailable",
      ready: "Ready",
    },
  };

  let lang = "fr";
  let api = null;
  let wired = false;
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.fr[k] || k;
  const el = {
    btnPick: document.getElementById("btnPick"),
    btnCopy: document.getElementById("btnCopy"),
    swatch: document.getElementById("swatch"),
    hex: document.getElementById("hex"),
    rgb: document.getElementById("rgb"),
    status: document.getElementById("status"),
    history: document.getElementById("history"),
  };

  let current = null;
  const history = [];

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (key) node.textContent = t(key);
    });
  }

  function setStatus(text, kind) {
    el.status.textContent = text || "";
    el.status.classList.toggle("ok", kind === "ok");
    el.status.classList.toggle("err", kind === "err");
  }

  function showColor(color) {
    if (!color || color.cancelled || !color.hex) return;
    current = color;
    el.swatch.style.background = color.hex;
    el.hex.textContent = color.hex;
    el.rgb.textContent = `${color.r}, ${color.g}, ${color.b}`;
    el.btnCopy.disabled = false;
    const key = color.hex.toUpperCase();
    if (!history.some((h) => h.hex.toUpperCase() === key)) {
      history.unshift(color);
      if (history.length > 24) history.pop();
      renderHistory();
    }
  }

  function renderHistory() {
    el.history.innerHTML = "";
    history.forEach((c) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="chip" style="background:${c.hex}"></span><code>${c.hex}</code>`;
      li.addEventListener("click", () => showColor(c));
      el.history.appendChild(li);
    });
  }

  function apiReady(timeoutMs) {
    const ms = typeof timeoutMs === "number" ? timeoutMs : 12000;
    return new Promise((resolve) => {
      if (window.pywebview && window.pywebview.api) return resolve(window.pywebview.api);
      const done = () => resolve(window.pywebview && window.pywebview.api);
      window.addEventListener("pywebviewready", done, { once: true });
      setTimeout(done, ms);
    });
  }

  window.__onScreenColor = (payload) => {
    showColor(payload);
    el.btnPick.disabled = false;
    el.btnPick.textContent = t("pick");
    setStatus(payload && payload.hex ? payload.hex : t("ready"), "ok");
  };
  window.__onScreenColorCancel = () => {
    el.btnPick.disabled = false;
    el.btnPick.textContent = t("pick");
    setStatus(t("cancelled"), "err");
  };

  function wireOnce() {
    if (wired) return;
    wired = true;

    el.btnPick.addEventListener("click", async () => {
      if (!api || !api.start_screen_pick) {
        setStatus(t("hostMissing"), "err");
        return;
      }
      el.btnPick.disabled = true;
      el.btnPick.textContent = t("picking");
      setStatus(t("picking"));
      try {
        const res = await api.start_screen_pick();
        el.btnPick.disabled = false;
        el.btnPick.textContent = t("pick");
        if (res && res.ok && res.hex) {
          showColor(res);
          setStatus(res.hex, "ok");
        } else if (res && res.cancelled) {
          setStatus(t("cancelled"), "err");
        } else {
          setStatus((res && res.error) || t("hostMissing"), "err");
        }
      } catch (e) {
        el.btnPick.disabled = false;
        el.btnPick.textContent = t("pick");
        setStatus(String(e.message || e), "err");
      }
    });

    el.btnCopy.addEventListener("click", async () => {
      if (!current) return;
      try {
        await navigator.clipboard.writeText(current.hex);
        setStatus(t("copied"), "ok");
      } catch (_) {
        setStatus(current.hex, "ok");
      }
    });
  }

  async function bindApi(next) {
    if (!next) return false;
    api = next;
    try {
      const settings = await api.get_suite_settings();
      if (settings && (settings.language === "en" || settings.language === "fr")) {
        lang = settings.language;
        document.documentElement.lang = lang;
      }
      if (settings && settings.accent) {
        document.documentElement.style.setProperty("--accent", settings.accent);
      }
    } catch (_) {}
    applyI18n();
    wireOnce();
    setStatus(t("ready"), "ok");
    return true;
  }

  async function boot() {
    const ready = await bindApi(await apiReady(12000));
    if (!ready) setStatus(t("hostMissing"), "err");
  }

  // Hub may inject the Api bridge after first paint — re-bind when ready.
  window.addEventListener("pywebviewready", () => {
    if (window.pywebview && window.pywebview.api) bindApi(window.pywebview.api);
  });

  boot();
})();
