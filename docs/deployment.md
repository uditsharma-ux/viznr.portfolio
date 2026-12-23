# Deployment

Nothing has been deployed. The current site at https://vizrn.vercel.app is untouched, and this repository is not connected to it.

## Try it first, without touching the live site

1. In Vercel, choose **Add New, Project** and import `uditsharma-ux/port`.
2. Give the project a **new** name, for example `vizrn-2`. Do not pick the existing project.
3. Accept the defaults. `vercel.json` already names the framework and the install and build commands.
4. Set `NEXT_PUBLIC_SITE_URL` to the address Vercel gives it, then redeploy, so links and share images point at the preview and not at the live site.

Keep the preview private with Vercel Authentication (Project, Settings, Deployment Protection) until you are ready.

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
