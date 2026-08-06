import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.ziptools',
    src: './embedded/ziptools/index.html',
    title: 'ZipTools',
    subtitle: 'Archives',
    segments: null,
  });
}
