/* Validatyr iOS app (v1.5.3, iOS Simulator), one real run of the espresso idea
   captured 2026-12-04: score 71/100, moderate signal. */
const D = '/lab/assets/validatyr-app';

export const VALIDATYR_ASSETS = {
  'validatyr-app': {
    stills: [
      { src: `${D}/idea-input.webp`, w: 1206, h: 2622, label: 'Idea input' },
      { src: `${D}/live-competitors.webp`, w: 1206, h: 2622, label: 'Live run: 6 competitors found on the radar' },
      { src: `${D}/live-research.webp`, w: 1206, h: 2622, label: 'Live run: researching' },
      { src: `${D}/report-score.webp`, w: 1206, h: 2622, label: 'Verdict: 71 out of 100' },
      { src: `${D}/report-summary.webp`, w: 1206, h: 2622, label: 'Report summary and biggest risks' },
      { src: `${D}/report-dimensions.webp`, w: 1206, h: 2622, label: 'Seven scored dimensions' },
    ],
    videos: [
      { mp4: `${D}/run.mp4`, webm: `${D}/run.webm`, poster: `${D}/run-poster.webp`, w: 590, h: 1282, label: 'Consent, then the live research run to the score (sped up)' },
      { mp4: `${D}/report.mp4`, webm: `${D}/report.webm`, poster: `${D}/report-poster.webp`, w: 590, h: 1282, label: 'Report: summary, risks and scores' },
    ],
  },
} as const;
