import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'mediakit.colorpicker',
    src: './embedded/colorpicker/index.html',
    title: 'ColorPicker',
    subtitle: 'Couleurs',
    segments: null,
  });
}
