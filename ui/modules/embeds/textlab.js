import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.textlab',
    src: './embedded/textlab/index.html',
    title: 'TextLab',
    subtitle: 'Atelier texte',
    segments: null,
  });
}
