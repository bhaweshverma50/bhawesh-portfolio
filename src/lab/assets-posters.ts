// Designed poster assets (HTML-rendered product shots). Same shape as NATIVE_ASSETS in assets-native.ts.
// PNG masters sit beside each WebP in public/lab/assets/<slug>/.
export const POSTER_ASSETS: Record<string, { stills: { src: string; w: number; h: number; label: string }[]; videos: { mp4: string; webm: string; poster: string; w: number; h: number; label: string }[] }> = {
  "perch": {
    "stills": [
      { "src": "/lab/assets/perch/poster-landscape.webp", "w": 2400, "h": 1500, "label": "Perch poster: the island expanded on a MacBook notch, with the four states (idle, minimal, compact, expanded)" },
      { "src": "/lab/assets/perch/poster-portrait.webp", "w": 1200, "h": 1500, "label": "Perch poster, portrait: now-playing island and the four states" }
    ],
    "videos": [
      {
        "mp4": "/lab/assets/perch/loop.mp4",
        "webm": "/lab/assets/perch/loop.webm",
        "poster": "/lab/assets/perch/loop-poster.webp",
        "w": 1200,
        "h": 750,
        "label": "Island springing between idle, minimal, compact, now playing and shelf (looping, 8.4 s)"
      }
    ]
  },
  "git-switch": {
    "stills": [
      { "src": "/lab/assets/git-switch/poster-landscape.webp", "w": 2400, "h": 1500, "label": "Git Switch poster: main window and menu bar popover (demo identities)" },
      { "src": "/lab/assets/git-switch/poster-portrait.webp", "w": 1200, "h": 1500, "label": "Git Switch poster, portrait: main window and popover (demo identities)" },
      { "src": "/lab/assets/git-switch/main-window.webp", "w": 2024, "h": 1288, "label": "Git Switch main window (identities replaced with demo data)" }
    ],
    "videos": []
  }
};
