import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.clipboard',
    src: './embedded/clipboard/index.html',
    title: 'ClipBoard',
    subtitle: 'Presse-papiers',
    segments: null,
  });
}
