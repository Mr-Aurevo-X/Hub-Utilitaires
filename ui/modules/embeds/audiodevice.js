import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.audiodevice',
    src: './embedded/audiodevice/index.html',
    title: 'AudioDevice',
    subtitle: 'Périphériques audio',
    segments: null,
  });
}
