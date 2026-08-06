
(function () {
  "use strict";
  function api() { return window.pywebview && window.pywebview.api; }
  async function call(method, ...args) {
    const a = api();
    if (!a || typeof a[method] !== "function") throw new Error("API indisponible");
    return a[method](...args);
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function switchTab(id) {
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      const on = btn.dataset.tab === id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".hub-panel").forEach((panel) => {
      const on = panel.dataset.panel === id;
      panel.classList.toggle("active", on);
      panel.hidden = !on;
    });
  }
  document.querySelectorAll(".hub-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("btnDatesGet")?.addEventListener("click", async () => {
    const path = document.getElementById("datesPath").value.trim();
    const st = document.getElementById("datesStatus");
    const out = document.getElementById("datesOut");
    try {
      const res = await call("get_file_dates", path);
      out.textContent = JSON.stringify(res, null, 2);
      if (res.ok) {
        document.getElementById("datesMod").value = res.modified || "";
        document.getElementById("datesAcc").value = res.accessed || "";
        st.textContent = "OK";
      } else st.textContent = res.error || "Erreur";
    } catch (e) { st.textContent = String(e.message || e); }
  });
  document.getElementById("btnDatesSet")?.addEventListener("click", async () => {
    const path = document.getElementById("datesPath").value.trim();
    const mod = document.getElementById("datesMod").value.trim();
    const acc = document.getElementById("datesAcc").value.trim();
    const st = document.getElementById("datesStatus");
    const out = document.getElementById("datesOut");
    try {
      const res = await call("set_file_dates", path, mod, acc);
      out.textContent = JSON.stringify(res, null, 2);
      st.textContent = res.ok ? "Dates mises à jour" : (res.error || "Erreur");
    } catch (e) { st.textContent = String(e.message || e); }
  });

})();
