import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.capture',
    src: './embedded/capture/index.html',
    title: 'Capture',
    subtitle: "Capture d'écran",
    segments: null,
  });
}
