import { mountEmbeddedApp } from "./_hub_util.js";

export async function mount(root) {
  await mountEmbeddedApp(root, {
    ns: 'utilkit.pdfkit',
    src: './embedded/pdfkit/index.html',
    title: 'PdfKit',
    subtitle: 'PDF',
    segments: null,
  });
}
