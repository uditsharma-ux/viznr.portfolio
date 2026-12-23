import { expect, test } from "@playwright/test";
import { routes } from "./helpers";

const titles: Record<string, RegExp> = {
  "/": /^Udeet Kumar Sharma — Product Designer & Creative Technologist \| VIZNR$/,
  "/projects/linguistics": /LINGUISTICS/,
};

for (const route of routes) {
  test(`${route} is served as finished HTML`, async ({ request, baseURL }) => {
    const res = await request.get(route);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain('"@type":"Person"');
    const title = html.match(/<title>(.*?)<\/title>/)![1].replaceAll("&amp;", "&");
    expect(title).toMatch(titles[route] ?? /VIZNR/);
    const canonical = html.match(/<link rel="canonical" href="(.*?)"/)![1];
    expect(new URL(canonical).pathname).toBe(route);
    expect(html).toMatch(/<meta name="description" content=".{40,}"/);
    const og = html.match(/<meta property="og:image" content="(.*?)"/)![1];
    expect((await request.get(new URL(new URL(og).pathname, baseURL).href)).status()).toBe(200);
  });
}

test("unknown addresses get a real 404", async ({ request }) => {
  expect((await request.get("/nope")).status()).toBe(404);
  expect((await request.get("/projects/nope")).status()).toBe(404);
});

test("sitemap lists every page and robots points at it", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const r of routes) expect(xml).toMatch(new RegExp(`<loc>https?://[^/<]+${r === "/" ? "/?" : r}</loc>`));
  expect(await (await request.get("/robots.txt")).text()).toContain("/sitemap.xml");
});

test("the phone number and unsupplied documents are not published", async ({ request }) => {
  const pdf = (await request.get("/Udeet_Kumar_Sharma_Resume.pdf")).status();
  for (const r of routes) {
    const html = await (await request.get(r)).text();
    expect(html).not.toMatch(/tel:|\+91[\s-]?\d/);
    expect(/Download résumé/.test(html)).toBe(pdf === 200);
    expect(html).not.toMatch(/credential id|verify certificate/i);
  }
});

test("the brand is spelled VIZNR, everywhere it is served", async ({ request }) => {
  // the wordmark is drawn, so its letters are checked by their shapes: N begins before R
  const mark = /M44\.8 0[^M]+M73\.2 0h6\.2l14[^M]+M105\.4 0h13\.2/;
  for (const r of routes) {
    const html = await (await request.get(r)).text();
    expect(html).toContain('aria-label="VIZNR"');
    expect(html).toMatch(mark);
    // one link may name the original site, which keeps its own address
    expect(html.replaceAll("https://vizrn.vercel.app/projects/linguistics", "")).not.toMatch(/vizrn/i);
    const files = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    for (const f of new Set(files)) expect((await (await request.get(f)).text()).replaceAll("https://vizrn.vercel.app/projects/linguistics", ""), f).not.toMatch(/vizrn/i);
  }
  for (const f of ["/sitemap.xml", "/robots.txt"]) expect(await (await request.get(f)).text()).not.toMatch(/vizrn/i);
});

test("every local link and picture resolves", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const r of routes) {
    const html = await (await request.get(r)).text();
    for (const m of html.matchAll(/(?:href|src|data-media|data-film|poster)="(\/[^"#?]*)/g)) if (!m[1].startsWith("/_next")) seen.add(m[1]);
  }
  expect(seen.size).toBeGreaterThan(20);
  for (const url of seen) expect((await request.get(url)).status(), url).toBe(200);
  await page.close();
});
