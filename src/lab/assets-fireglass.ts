/* Fireglass: existing screenshots and launch-video clips from the project repo
   (~/Downloads/MyStuff/Projects/firetv-home: docs/screenshots and
   brag-output-2026-10-21-225815/composition/assets), converted for the lab.
   tv-home-featured and the home clip show third-party show artwork. */
const D = '/lab/assets/fireglass';

export const FIREGLASS_ASSETS = {
  fireglass: {
    stills: [
      { src: `${D}/tv-home-wallpaper.webp`, w: 1920, h: 1080, label: 'TV home with a live wallpaper' },
      { src: `${D}/tv-home-minimal.webp`, w: 1920, h: 1080, label: 'TV home, minimal style' },
      { src: `${D}/tv-home-featured.webp`, w: 1920, h: 1080, label: 'TV home, featured carousel' },
      { src: `${D}/tv-customise-home.webp`, w: 1920, h: 1080, label: 'Customise home' },
      { src: `${D}/tv-lights.webp`, w: 1920, h: 1080, label: 'Room lights from the TV' },
      { src: `${D}/tv-screensaver-clock.webp`, w: 1920, h: 1080, label: 'Clock screensaver' },
      { src: `${D}/tv-apps-in-use.webp`, w: 1920, h: 1080, label: 'Apps in use switcher' },
      { src: `${D}/phone-remote.webp`, w: 720, h: 1524, label: 'Phone remote' },
      { src: `${D}/phone-apps.webp`, w: 720, h: 1524, label: 'Phone: open apps on the TV' },
      { src: `${D}/phone-wallpapers.webp`, w: 1440, h: 2400, label: 'Phone: pick a TV wallpaper' },
      { src: `${D}/phone-settings.webp`, w: 720, h: 1524, label: 'Phone: settings' },
    ],
    videos: [
      { mp4: `${D}/home.mp4`, webm: `${D}/home.webm`, poster: `${D}/home-poster.webp`, w: 1440, h: 810, label: 'TV home, featured rotating' },
      { mp4: `${D}/switcher.mp4`, webm: `${D}/switcher.webm`, poster: `${D}/switcher-poster.webp`, w: 1440, h: 810, label: 'Apps in use switcher' },
      { mp4: `${D}/colour.mp4`, webm: `${D}/colour.webm`, poster: `${D}/colour-poster.webp`, w: 1440, h: 810, label: 'Lights: stepping through colours' },
    ],
  },
} as const;
