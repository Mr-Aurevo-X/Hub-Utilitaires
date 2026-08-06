import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.fontmanager',
    src: './embedded/fontmanager/index.html',
    title: 'FontManager',
    subtitle: 'Polices',
    segments: null,
  });
}
