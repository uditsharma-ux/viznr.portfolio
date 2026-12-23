# Deployment

The live site at https://vizrn.vercel.app is a different Vercel project (`vizrn`, from the repository `portfolio`) and has not been touched.

## Where things are

This repository is connected to its own Vercel project, `vizrn-v2`.

| Branch | Address |
| --- | --- |
| `main` | https://vizrn-v2.vercel.app |
| `art-direction` | https://vizrn-v2-git-art-direction-linguistic4.vercel.app |
| any other | its own preview, on every push |

Both are open without a login, so that they can be tried on any device. Branch previews tell search engines not to list them. To close them again, turn on Vercel Authentication under Project, Settings, Deployment Protection.

A preview works out its own address for links and share images. `NEXT_PUBLIC_SITE_URL` is only needed for a permanent address other than `vizrn.vercel.app`.

To accept the art direction, merge `art-direction` into `main`. To go back, `checkpoint/vizrn-2.0` holds the version before it.

## Replace the live site

Do this only when you have decided to.

1. In the new project, open **Settings, Domains** and add `vizrn.vercel.app`. Vercel will ask to move it from the old project.
2. Remove `NEXT_PUBLIC_SITE_URL` or set it to `https://vizrn.vercel.app`, and redeploy.
3. Keep the old project. To go back, move the domain back to it.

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
