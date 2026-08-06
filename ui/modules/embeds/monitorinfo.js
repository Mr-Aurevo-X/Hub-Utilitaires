import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.monitorinfo',
    src: './embedded/monitorinfo/index.html',
    title: 'MonitorInfo',
    subtitle: 'Écrans',
    segments: null,
  });
}
