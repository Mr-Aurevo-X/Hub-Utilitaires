import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.focusblock',
    src: './embedded/focusblock/index.html',
    title: 'FocusBlock',
    subtitle: 'Blocage focus',
    segments: null,
  });
}
