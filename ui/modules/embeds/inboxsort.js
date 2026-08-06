import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.inboxsort',
    src: './embedded/inboxsort/index.html',
    title: 'InboxSort',
    subtitle: 'Tri inbox',
    segments: null,
  });
}
