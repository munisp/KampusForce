import { describe, expect, it, beforeAll } from "vitest";
import { Hono } from "hono";
import fs from "fs";
import path from "path";
import { serveStaticFiles, isAppPath, PUBLIC_PAGES } from "./vite";

const dist = path.resolve(process.cwd(), "dist/public");
const html = { accept: "text/html" };

describe("isAppPath", () => {
  it("knows the single-page app's own routes", () => {
    for (const p of ["/", "/signup", "/auth/callback", "/recruit/accept", "/rep", "/rep/earnings", "/vendor", "/ops", "/sales", "/identity", "/architecture"])
      expect(isAppPath(p), p).toBe(true);
  });
  it("does not claim public pages or unknown paths", () => {
    for (const p of ["/students", "/vendors", "/faq", "/repository", "/vendorsx", "/wp-login.php", "/random"])
      expect(isAppPath(p), p).toBe(false);
  });
});

describe.skipIf(!fs.existsSync(path.join(dist, "students/index.html")))("serveStaticFiles (after a build)", () => {
  let app: Hono;
  beforeAll(() => { app = new Hono(); serveStaticFiles(app as never); });
  it("serves every public page as real HTML", async () => {
    for (const slug of PUBLIC_PAGES) {
      const r = await app.request(`/${slug}`, { headers: html });
      expect(r.status, slug).toBe(200);
      const body = await r.text();
      expect(body, slug).toContain('rel="canonical"');
      expect(body, slug).toContain("<h1>");
    }
  });
  it("redirects a trailing slash to the canonical page", async () => {
    const r = await app.request("/students/", { headers: html });
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("/students");
  });
  it("gives app routes the app", async () => {
    const r = await app.request("/rep/earnings", { headers: html });
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('id="root"');
  });
  it("answers unknown pages with a real 404 page", async () => {
    const r = await app.request("/no-such-page", { headers: html });
    expect(r.status).toBe(404);
    expect(await r.text()).toContain("noindex");
  });
  it("answers unknown non-HTML requests with JSON 404", async () => {
    const r = await app.request("/no-such-thing.json", { headers: { accept: "application/json" } });
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: "Not Found" });
  });
  it("ships the sitemap, robots and share image", async () => {
    expect((await app.request("/sitemap.xml")).status).toBe(200);
    const robots = await (await app.request("/robots.txt")).text();
    expect(robots).toContain("Sitemap:");
    expect(robots).toContain("Disallow: /rep");
    expect((await app.request("/og/kampusforce-og.png")).status).toBe(200);
  });
});
