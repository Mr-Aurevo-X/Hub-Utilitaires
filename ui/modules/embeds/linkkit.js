import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.linkkit',
    src: './embedded/linkkit/index.html',
    title: 'LinkKit',
    subtitle: 'Liens',
    segments: null,
  });
}
