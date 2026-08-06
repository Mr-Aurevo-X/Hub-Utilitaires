import { mountEmbeddedApp } from "./_hub_util.js";

const APPS = [
  { id: "capture", ns: "mediakit.capture", title: "Capture", subtitle: "Capture d'écran" },
  { id: "imgbatch", ns: "mediakit.imgbatch", title: "ImgBatch", subtitle: "Traitement images" },
  { id: "colorpicker", ns: "mediakit.colorpicker", title: "ColorPicker", subtitle: "Pipette" },
  { id: "fontmanager", ns: "mediakit.fontmanager", title: "FontManager", subtitle: "Polices" },
  { id: "monitorinfo", ns: "mediakit.monitorinfo", title: "MonitorInfo", subtitle: "Écrans" },
  { id: "audiodevice", ns: "mediakit.audiodevice", title: "AudioDevice", subtitle: "Audio" },
  { id: "wallpaperpick", ns: "mediakit.wallpaperpick", title: "WallpaperPick", subtitle: "Fonds d'écran" },
];

export async function mount(root) {
  let current = APPS[0].id;
  const shell = document.createElement("div");
  shell.className = "hub-embed-shell";
  shell.innerHTML = `
    <header class="hub-embed-head">
      <div>
        <h1 class="hub-embed-title">MediaKit</h1>
        <p class="hub-embed-sub">Média — interface d'origine in-hub</p>
      </div>
    </header>
    <div class="hub-seg" role="tablist" id="mkSeg"></div>
    <div id="mkMount" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>`;
  root.innerHTML = "";
  root.appendChild(shell);
  const seg = shell.querySelector("#mkSeg");
  const mountEl = shell.querySelector("#mkMount");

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
