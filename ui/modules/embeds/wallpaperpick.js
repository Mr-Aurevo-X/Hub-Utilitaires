import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.wallpaperpick',
    src: './embedded/wallpaperpick/index.html',
    title: 'WallpaperPick',
    subtitle: "Fonds d'écran",
    segments: null,
  });
}
