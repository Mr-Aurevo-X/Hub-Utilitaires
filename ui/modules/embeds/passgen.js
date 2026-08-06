import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.passgen',
    src: './embedded/passgen/index.html',
    title: 'PassGen',
    subtitle: 'Générateur de mots de passe',
    segments: null,
  });
}
