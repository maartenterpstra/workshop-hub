// Runs before `vite dev` and `vite build` (predev/prebuild hooks); writes public/sitemap.xml.

import { writeFileSync } from "fs";
import { resolve } from "path";
import { loadEnv } from "vite";

const BASE_URL = "https://workshop-spark-25.lovable.app";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const entries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/program", changefreq: "weekly", priority: "0.9" },
  { path: "/abstracts", changefreq: "weekly", priority: "0.8" },
  { path: "/submission", changefreq: "weekly", priority: "0.9" },
  { path: "/registration", changefreq: "monthly", priority: "0.8" },
  { path: "/organizers", changefreq: "monthly", priority: "0.7" },
  { path: "/venue", changefreq: "monthly", priority: "0.7" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/reviewers", changefreq: "monthly", priority: "0.6" },
];

function generateSitemap(items: SitemapEntry[]) {
  const urls = items.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
  ].join("\n");
}

// Only public production records enter the sitemap. Never include private DOI drafts.
const env = loadEnv("production", process.cwd(), "VITE_");
if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  try {
    const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/get_published_abstracts`, {
      method: "POST", headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      for (const p of await response.json()) if (/^[a-z0-9-]+$/.test(p.slug)) entries.push({path: `/abstracts/${p.slug}`, changefreq: "yearly", priority: "0.7"});
    }
  } catch { console.warn("Published abstract sitemap entries will be refreshed on the next publish."); }
}
writeFileSync(resolve("public/sitemap.xml"), generateSitemap(entries));
console.log(`sitemap.xml written (${entries.length} entries)`);
