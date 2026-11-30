import type { Hono } from "hono";
import type { HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "fs";
import path from "path";

type App = Hono<{ Bindings: HttpBindings }>;

// Public, crawlable pages built by scripts/public-pages/build.mjs into dist/public/<slug>/index.html.
export const PUBLIC_PAGES = ["students", "vendors", "how-it-works", "faq", "spot-a-scam", "make-money-in-university", "about"] as const;
// Paths the single-page app owns (React Router). Anything else that asks for HTML gets a real 404.
const APP_PATHS = /^\/(?:$|signup|auth\/|recruit\/|rep(?:\/|$)|vendor(?:\/|$)|ops(?:\/|$)|sales(?:\/|$)|architecture(?:\/|$)|identity(?:\/|$))/;

export function isAppPath(p: string): boolean {
  return APP_PATHS.test(p);
}

export function serveStaticFiles(app: App) {
  const distPath = path.resolve(process.cwd(), "dist/public"); // same root as serveStatic below (cwd = /app in the image)
  const read = (file: string) => fs.readFileSync(path.resolve(distPath, file), "utf-8");

  for (const slug of PUBLIC_PAGES) {
    app.get(`/${slug}`, (c) => c.html(read(`${slug}/index.html`)));
    app.get(`/${slug}/`, (c) => c.redirect(`/${slug}`, 301));
  }

  app.use("*", serveStatic({ root: "./dist/public" }));

  app.notFound((c) => {
    const accept = c.req.header("accept") ?? "";
    if (!accept.includes("text/html")) {
      return c.json({ error: "Not Found" }, 404);
    }
    if (isAppPath(c.req.path)) return c.html(read("index.html"));
    const notFound = path.resolve(distPath, "404.html");
    return fs.existsSync(notFound) ? c.html(fs.readFileSync(notFound, "utf-8"), 404) : c.html(read("index.html"), 404);
  });
}
