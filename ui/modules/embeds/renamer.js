import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.renamer',
    src: './embedded/renamer/index.html',
    title: 'Renamer',
    subtitle: 'Renommage',
    segments: null,
  });
}
