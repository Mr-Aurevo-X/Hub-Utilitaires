import { createLaunchModule } from "./_launch.js";

const mod = createLaunchModule({
  id: "utilkit",
  title: "UtilKit",
  blurb: "Text · Clip · Link · Pass · Trad · Pdf · Zip · Rename · Inbox · Focus · Hotkeys",
});

export const mount = mod.mount;
