import { createServerFn } from "@tanstack/react-start";

const SITE_URL = "https://storycircle.app";

interface SitemapRoute {
  path: string;
  lastmod: string;
  changefreq: string;
  priority: string;
}

const generateSitemapXml = createServerFn().handler(async () => {
  const routes: SitemapRoute[] = [
    { path: "/", lastmod: "2026-07-19", changefreq: "weekly", priority: "1.0" },
    { path: "/quiz", lastmod: "2026-07-19", changefreq: "weekly", priority: "0.9" },
    { path: "/onboarding", lastmod: "2026-07-19", changefreq: "monthly", priority: "0.8" },
    { path: "/login", lastmod: "2026-07-19", changefreq: "monthly", priority: "0.6" },
    { path: "/payment/success", lastmod: "2026-07-19", changefreq: "monthly", priority: "0.4" },
  ];

  const urls = routes
    .map(
      (route) => `  <url>
    <loc>${SITE_URL}${route.path}</loc>
    <lastmod>${route.lastmod}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
});

export async function GET() {
  const xml = await generateSitemapXml();
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
