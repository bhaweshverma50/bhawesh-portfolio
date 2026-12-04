# bhawesh.dev

Portfolio of Bhawesh Verma. Vite + React 18 + TypeScript, hash routes, one
WebGL2 stage drawn on demand. The idea: letters are the only material, and
distance decides what they are.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # typecheck + production build to dist/
npx playwright test  # e2e smoke against the production build (uses system Chrome)
```

## Where things live

| Path | What |
| --- | --- |
| `src/site/` | The site: router (`index.tsx`), home, pages, contact form, WebGL stage (`stage.ts`, `gl.ts`, `type.ts`) |
| `src/site/data/content.ts` | All copy and project facts shown on the site |
| `src/site/data/assets*.ts` | Media manifests (screenshots, videos, posters) per project |
| `public/media/` | Project screenshots and clips |
| `content/posts/*.md` | Writing; `npm run posts` turns them into `src/data/posts.generated.ts` |
| `src/data/projects.ts` | Long-form project copy used on case-study pages |
| `scripts/brand/` | Source for the favicon set and share image (`node scripts/brand/render.mjs`) |
| `api/contact.ts` | Contact form endpoint (Brevo; needs `BREVO_API_KEY`) |
| `server.mjs` | Zero-dependency production server (static, gzip, byte ranges for video, contact API) |

Routes: `/#/`, `/#/work`, `/#/project/<slug>`, `/#/writing`, `/#/post/<slug>`, `/#/contact`.

## Deploy

Cloud Run, project `bhawesh-sites`, region `asia-southeast1`:

```bash
gcloud run deploy bhawesh-portfolio --source . --project bhawesh-sites --region asia-southeast1
```

The Dockerfile builds the site and runs `server.mjs`.
