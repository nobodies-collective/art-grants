// scripts/previews.ts
import { mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
var escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
var fileOf = (at) => /^\/[a-z0-9-]+\/[a-z0-9-]+$/i.test(at) && !/^\/(css|js|fonts)\//i.test(at) ? `${at.slice(1)}.html` : null;
function withPreview(html, p, origin) {
  const title = escape(`${p.title} \xB7 ${p.event}`), about = escape(p.summary.replace(/\s+/g, " ").trim().slice(0, 200));
  const head = `<title>${title}</title>
<meta name="description" content="${about}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${escape(origin + p.path)}">
${p.image ? `<meta property="og:image" content="${escape(p.image)}">
<meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`}
`;
  const from = html.indexOf("<title>"), to = html.indexOf(`<link rel="icon"`);
  if (from < 0 || to < from) throw new Error("the page has no place for it");
  return html.slice(0, from) + head + html.slice(to);
}
function filesFor(html, list, events, origin) {
  const names = new Map(events.map((e) => [e.slug, e.title])), files = /* @__PURE__ */ new Map();
  for (const a of list) {
    const at = new URL(a.page).pathname, file = fileOf(at), event = at.split("/")[1];
    if (!file) continue;
    files.set(file, withPreview(html, { path: at, title: a.title, event: names.get(event) ?? a.year, summary: a.summary || a.description || "", image: a.images[0] ?? null }, origin));
    files.set(`${event}/index.html`, html);
  }
  return files;
}
async function writePreviews(into) {
  const html = readFileSync(path.join(into, "404.html"), "utf8"), site = /data-api="(https:\/\/[^"]+)"/.exec(html)?.[1], origin = `https://${readFileSync(path.join(into, "CNAME"), "utf8").trim()}`;
  if (!site) throw new Error("404.html does not say where the site is");
  const get = async (what) => {
    const r = await fetch(site + what);
    if (!r.ok) throw new Error(`${what}: ${r.status}`);
    return await r.json();
  };
  const files = filesFor(html, (await get("/api/public")).artworks, (await get("/api/seasons")).seasons, origin);
  if (!files.size) throw new Error("no artworks in the answer");
  const ours = /* @__PURE__ */ new Set(["css", "js", "fonts"]);
  let gone = 0;
  for (const dir of readdirSync(into, { withFileTypes: true })) if (dir.isDirectory() && !dir.name.startsWith(".") && !ours.has(dir.name)) {
    for (const f of readdirSync(path.join(into, dir.name))) if (f.endsWith(".html") && !files.has(`${dir.name}/${f}`)) {
      rmSync(path.join(into, dir.name, f));
      gone++;
    }
  }
  for (const [file, text] of files) {
    mkdirSync(path.dirname(path.join(into, file)), { recursive: true });
    writeFileSync(path.join(into, file), text);
  }
  return `${files.size} files for artworks and events, ${gone} taken away`;
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) console.log(await writePreviews(process.argv[2] ?? "."));
export {
  fileOf,
  filesFor,
  withPreview,
  writePreviews
};
