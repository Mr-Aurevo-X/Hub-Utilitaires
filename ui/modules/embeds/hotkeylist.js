import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.hotkeylist',
    src: './embedded/hotkeylist/index.html',
    title: 'HotkeyList',
    subtitle: 'Raccourcis',
    segments: null,
  });
}
