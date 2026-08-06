import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.imgbatch',
    src: './embedded/imgbatch/index.html',
    title: 'ImgBatch',
    subtitle: 'Images batch',
    segments: null,
  });
}
