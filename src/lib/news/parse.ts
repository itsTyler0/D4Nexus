import type { NewsCategory } from "@/lib/types";

export interface FeedItem { id: string; title: string; url: string; publishedAt: string | null; description: string; imageUrl?: string | null }

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", mdash: "—", ndash: "–", hellip: "…" };
export const decode = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#(x?)([\da-f]+);/gi, (_m, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
const text = (html: string) => decode(html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const iso = (s: string | undefined) => {
  const t = s ? Date.parse(s) : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};
const articleId = (url: string) => /\/article\/(\d+)/.exec(url)?.[1] ?? null;
const HOST = "https://news.blizzard.com";
/** Hosts Blizzard serves its news images from. next.config.ts allows the same ones. */
export const IMAGE_HOSTS = ["bnetcmsus-a.akamaihd.net", "blz-contentstack-images.akamaized.net"];
const image = (...urls: (string | undefined)[]) => {
  for (const u of urls) try { const x = new URL(u ?? "", HOST); if (IMAGE_HOSTS.includes(x.hostname)) { x.protocol = "https:"; return x.href; } } catch { /* try the next one */ }
  return null;
};

interface Card { title: string; newsUrl: string; lastUpdated?: string; summary?: string; staticAsset?: { imageUrl?: string }; staticTextlessAsset?: { imageUrl?: string } }
/** The official page ships its cards as JSON inside script tags, which has exact titles, dates and summaries. */
function embeddedCards(body: string): Card[] {
  let data = "";
  for (const m of body.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) try { data += JSON.parse(m[1]); } catch { /* skip a damaged chunk */ }
  const cards: Card[] = [];
  const mark = '"properties":{';
  for (let at = data.indexOf(mark); at >= 0; at = data.indexOf(mark, at + 1)) {
    const start = at + mark.length - 1;
    let depth = 0, quoted = false;
    for (let i = start; i < Math.min(data.length, start + 20_000); i++) {
      const c = data[i];
      if (c === "\\") i++;
      else if (c === '"') quoted = !quoted;
      else if (!quoted && c === "{") depth++;
      else if (!quoted && c === "}" && --depth === 0) {
        try { const o = JSON.parse(data.slice(start, i + 1)); if (typeof o.title === "string" && typeof o.newsUrl === "string") cards.push(o); } catch { /* not a card */ }
        break;
      }
    }
  }
  return cards;
}

/** Accepts RSS, Atom, or the feed's HTML card list. Only keeps links to official articles. */
export function parseFeed(body: string): FeedItem[] {
  const out = new Map<string, FeedItem>();
  const add = (title: string, href: string, date: string | undefined, description: string, imageUrl: string | null = null) => {
    let url: URL;
    try { url = new URL(decode(href), HOST); } catch { return; }
    const id = articleId(url.pathname);
    const t = text(title);
    if (!id || url.origin !== HOST || !t) return;
    const prev = out.get(id);
    out.set(id, { id, title: prev?.title ?? t, url: url.origin + url.pathname, publishedAt: prev?.publishedAt ?? iso(date), description: prev?.description || text(description), imageUrl: prev?.imageUrl ?? imageUrl });
  };
  const tag = (block: string, name: string) => new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(block)?.[1];

  for (const [block] of body.matchAll(/<(?:item|entry)[\s>][\s\S]*?<\/(?:item|entry)>/gi)) {
    const link = tag(block, "link")?.trim() || /<link[^>]*href="([^"]+)"/i.exec(block)?.[1] || "";
    add(tag(block, "title") ?? "", decode(link), tag(block, "pubDate") ?? tag(block, "published") ?? tag(block, "updated"), tag(block, "description") ?? tag(block, "summary") ?? "");
  }
  if (!out.size) for (const c of embeddedCards(body)) add(c.title, c.newsUrl, c.lastUpdated, c.summary ?? "", image(c.staticTextlessAsset?.imageUrl, c.staticAsset?.imageUrl));
  if (!out.size) {
    const anchors = [...body.matchAll(/<a\b[^>]*href="([^"]*\/article\/\d+[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)];
    anchors.forEach((m, i) => {
      const end = anchors[i + 1]?.index ?? body.length;
      const card = body.slice(m.index, Math.min(end, m.index + 6000));
      const heading = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(card)?.[1] ?? /aria-label="([^"]+)"/i.exec(m[0])?.[1] ?? /class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\//i.exec(card)?.[1] ?? m[2];
      const date = /<time[^>]*datetime="([^"]+)"/i.exec(card)?.[1] ?? /timestamp="([^"]+)"/i.exec(card)?.[1];
      add(heading, m[1], date, /<p[^>]*>([\s\S]*?)<\/p>/i.exec(card)?.[1] ?? "");
    });
  }
  return [...out.values()];
}

const RULES: [NewsCategory, RegExp][] = [
  ["ptr", /\bPTR\b|public test realm/i],
  ["patch", /patch notes|hotfix|\bpatch\b|bug fix/i],
  ["maintenance", /maintenance|downtime|server (issue|status)/i],
  ["campfire", /campfire/i],
  ["developer", /developer update|livestream|dev(eloper)? (diary|insight)|behind the scenes/i],
  ["expansion", /expansion|vessel of hatred|lord of hatred/i],
  ["season", /\bseason\b/i],
  ["event", /\bevent\b|midwinter|lunar|blizzcon|challenge|bonus|weekend|celebrat|blight/i],
];
export const categorize = (title: string, description = ""): NewsCategory => RULES.find(([, r]) => r.test(title))?.[0] ?? RULES.find(([, r]) => r.test(description))?.[0] ?? "general";
export const isMajor = (title: string, c: NewsCategory) => c === "patch" || c === "expansion" || (c === "season" && /\bseason of\b|begins|launch|now live|arrives/i.test(title));

/**
 * A short lead-in, never the article: at most 200 characters of the publisher's own
 * feed description, cut at a sentence or word. Editors can replace it in admin.
 */
export function shortSummary(description: string, title: string): string {
  const d = description.trim();
  if (!d) return `Read "${title}" on Blizzard's site.`;
  if (d.length <= 200) return d;
  const cut = d.slice(0, 200);
  const stop = cut.lastIndexOf(". ");
  return stop > 80 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

export interface Named { entity: "item" | "skill" | "boss" | "class"; id: string; name: string }
/** Names mentioned in a text. Short or everyday words are skipped, since they give false matches. */
/** Plain text of an official article page. Used to look for names, then thrown away. */
export function articleText(page: string): string {
  const start = page.search(/<section[^>]*class="[^"]*\bblog\b/i);
  if (start < 0) return "";
  const end = page.indexOf("</article>", start);
  const body = page.slice(start, end < 0 ? undefined : end).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  return decode(body.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export function findMentions(body: string, names: Named[]): Named[] {
  const hay = ` ${body.replace(/[’‘]/g, "'").replace(/\s+/g, " ")} `;
  return names.filter((n) => {
    if (n.entity !== "class" && n.name.length < 6) return false;
    const esc = n.name.replace(/[’‘]/g, "'").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Case-sensitive: "Blood Mist" the skill, not "blood mist" in prose.
    return new RegExp(`[^\\w]${esc}(?:'s|s)?[^\\w]`).test(hay);
  });
}
