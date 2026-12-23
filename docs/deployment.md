# Deployment

This repository, `port`, is connected to its own Vercel project, `viznr`.

| Address | Serves |
| --- | --- |
| https://viznr.vercel.app | The branch `main`, which is production |
| https://vizrn-v2.vercel.app | The same. It is the first address of this project, under the old spelling |
| `viznr-git-<branch>-linguistic4.vercel.app` | Any other branch, on every push |

`art-direction` was merged into `main` in December 2026.

All of them are open without a login, so that they can be tried on any device. To close them, turn on Vercel Authentication under Project, Settings, Deployment Protection.

The original portfolio is a different Vercel project, `vizrn`, built from the repository `portfolio`. It keeps its own address, https://vizrn.vercel.app, and has not been touched.

## Change the site

Push to a branch, look at its preview, then merge it into `main`. Every push to `main` goes live at the addresses above.

To retire the old spelling, open **Settings, Domains** in the project and redirect `vizrn-v2.vercel.app` to `viznr.vercel.app`.

To go back, the branch `checkpoint/vizrn-2.0` holds the version before the art direction pass. It was made under the old spelling and keeps it.

## Addresses inside the site

Links, the sitemap and share images use `NEXT_PUBLIC_SITE_URL` when it is set, which it is for `art-direction`. A preview without it answers for its own address, and everything else uses https://viznr.vercel.app.

## What it needs

- Node 22 or newer, set in Project, Settings if the default differs.
- No database, functions, secrets or paid features. Every route is built ahead of time.

`next.config.ts` sets security headers and long cache times for models, textures and media. If you replace a file in `public/work` without renaming it, returning visitors can see the old one for up to a day, and once more after that while the new one loads.

## Any other host

```bash
npm ci
```

```bash
npm run build
```

```bash
npm run start
```

This serves the site on port 3000 behind any proxy that can reach it.
