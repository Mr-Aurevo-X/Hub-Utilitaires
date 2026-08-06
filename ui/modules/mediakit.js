import { createLaunchModule } from "./_launch.js";

const mod = createLaunchModule({
  id: "mediakit",
  title: "MediaKit",
  blurb: "Capture · Img · Color · Font · Monitor · Audio · Wallpaper",
});

export const mount = mod.mount;
