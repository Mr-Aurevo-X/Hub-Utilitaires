import { mountEmbeddedApp } from "./_hub_util.js";

const APPS = [
  { id: "textlab", ns: "utilkit.textlab", title: "TextLab", subtitle: "Atelier texte" },
  { id: "clipboard", ns: "utilkit.clipboard", title: "ClipBoard", subtitle: "Presse-papiers" },
  { id: "linkkit", ns: "utilkit.linkkit", title: "LinkKit", subtitle: "Liens & raccourcis" },
  { id: "passgen", ns: "utilkit.passgen", title: "PassGen", subtitle: "Mots de passe" },
  { id: "pdfkit", ns: "utilkit.pdfkit", title: "PdfKit", subtitle: "PDF" },
  { id: "ziptools", ns: "utilkit.ziptools", title: "ZipTools", subtitle: "Archives" },
  { id: "renamer", ns: "utilkit.renamer", title: "Renamer", subtitle: "Renommage batch" },
  { id: "inboxsort", ns: "utilkit.inboxsort", title: "InboxSort", subtitle: "Tri inbox" },
  { id: "focusblock", ns: "utilkit.focusblock", title: "FocusBlock", subtitle: "Blocage focus" },
  { id: "hotkeylist", ns: "utilkit.hotkeylist", title: "HotkeyList", subtitle: "Raccourcis clavier" },
];

export async function mount(root) {
  let current = APPS[0].id;
  const shell = document.createElement("div");
  shell.className = "hub-embed-shell";
  shell.innerHTML = `
    <header class="hub-embed-head">
      <div>
        <h1 class="hub-embed-title">UtilKit</h1>
        <p class="hub-embed-sub">Outils utilitaires — interface d'origine in-hub</p>
      </div>
    </header>
    <div class="hub-seg" role="tablist" id="ukSeg"></div>
    <div id="ukMount" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>`;
  root.innerHTML = "";
  root.appendChild(shell);
  const seg = shell.querySelector("#ukSeg");
  const mountEl = shell.querySelector("#ukMount");

  function renderSeg() {
    seg.innerHTML = APPS.map(
      (a) =>
        `<button type="button" class="hub-seg-btn${a.id === current ? " is-active" : ""}" data-id="${a.id}">${a.title}</button>`
    ).join("");
  }

  async function show(id) {
    current = id;
    renderSeg();
    const app = APPS.find((a) => a.id === id) || APPS[0];
    mountEl.innerHTML = "";
    await mountEmbeddedApp(mountEl, {
      ns: app.ns,
      src: `./embedded/${app.id}/index.html`,
      title: app.title,
      subtitle: app.subtitle,
      segments: null,
    });
    // remove nested double header: keep only iframe wrap
    const head = mountEl.querySelector(".hub-embed-head");
    if (head) head.remove();
  }

  seg.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-id]");
    if (!btn) return;
    show(btn.getAttribute("data-id"));
  });

  await show(current);
}
