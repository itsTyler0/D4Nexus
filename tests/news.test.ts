import { describe, expect, it } from "vitest";
import { due, wants } from "@/lib/news/digest";
import { articleText, categorize, findMentions, isMajor, parseFeed, shortSummary } from "@/lib/news/parse";
import { robotsAllows } from "@/lib/news/sync";

const RSS = `<?xml version="1.0"?><rss><channel><title>x</title>
<item><title><![CDATA[Diablo IV Patch Notes &amp; Hotfixes]]></title><link>https://news.blizzard.com/en-us/article/24316980/patch</link><guid>24316980</guid><pubDate>Tue, 15 Dec 2026 18:00:00 GMT</pubDate><description>&lt;p&gt;Shako has been &lt;b&gt;fixed&lt;/b&gt;.&lt;/p&gt;</description></item>
<item><title>Evil</title><link>https://evil.example/a</link><guid>1</guid></item></channel></rss>`;

describe("feed parsing", () => {
  it("reads items as plain text", () => {
    const [a] = parseFeed(RSS);
    expect(a.title).toBe("Diablo IV Patch Notes & Hotfixes");
    expect(a.url).toContain("news.blizzard.com");
    expect(a.publishedAt).toBe("2026-12-15T18:00:00.000Z");
    expect(a.description).not.toContain("<");
  });
  it("keeps links on Blizzard's own domain", () => expect(parseFeed(RSS).every((x) => new URL(x.url).hostname.endsWith("blizzard.com"))).toBe(true));
  it("reads the cards embedded in the official page", () => {
    const card = { contentItems: [{ properties: { title: 'Brave the "Blight" {now}', summary: "It returns.", lastUpdated: "2026-12-17T18:00:00Z", cxpProduct: { title: "Diablo IV" }, staticTextlessAsset: { imageUrl: "https://bnetcmsus-a.akamaihd.net/cms/a.png" }, newsUrl: "https://news.blizzard.com/en-us/article/24322563/brave" } }] };
    const chunk = JSON.stringify(`5:${JSON.stringify(card)}`);
    const html = `<script>self.__next_f.push([1,${chunk}])</script>`;
    expect(parseFeed(html)).toEqual([{ id: "24322563", title: 'Brave the "Blight" {now}', url: "https://news.blizzard.com/en-us/article/24322563/brave", publishedAt: "2026-12-17T18:00:00.000Z", description: "It returns.", imageUrl: "https://bnetcmsus-a.akamaihd.net/cms/a.png" }]);
  });
  it("reads the article body as text and ignores the rest of the page", () => {
    const page = `<nav>Shop</nav><article class="Content"><section class="blog"><p>Loyalty&#39;s Mantle</p><ul><li>Damage up<script>x()</script></li></ul></section></article><footer>Hydra</footer>`;
    expect(articleText(page)).toBe("Loyalty's Mantle Damage up");
    expect(articleText("<html>blocked</html>")).toBe("");
  });
  it("returns nothing for junk", () => expect(parseFeed("<html>blocked</html>")).toEqual([]));
});
describe("classification", () => {
  it.each([["Diablo IV Patch Notes", "patch"], ["Watch the Next Campfire Chat", "campfire"], ["3.4 PTR: What You Need to Know", "ptr"], ["Scheduled Maintenance", "maintenance"]])("%s → %s", (t, c) => expect(categorize(t)).toBe(c));
  it("treats patches as major", () => { expect(isMajor("Patch notes", "patch")).toBe(true); expect(isMajor("Fan art", "general")).toBe(false); });
  it("keeps summaries short", () => expect(shortSummary("word ".repeat(300), "T").length).toBeLessThanOrEqual(201));
  it("matches whole names only", () => { const n = [{ entity: "item" as const, id: "shako", name: "Harlequin Crest" }, { entity: "skill" as const, id: "x", name: "Flurry" }]; expect(findMentions("The Harlequin Crest changed. Flurrying is not a skill.", n).map((x) => x.id)).toEqual(["shako"]); });
});
describe("robots.txt", () => {
  const r = "User-agent: Bad\nDisallow: /\n\nUser-agent: *\nDisallow: /search\nAllow: /search/help\n";
  it("follows the wildcard group and the longest match", () => { expect(robotsAllows(r, "/en-us/feed/diablo-4")).toBe(true); expect(robotsAllows(r, "/search?q=1")).toBe(false); expect(robotsAllows(r, "/search/help")).toBe(true); });
});
describe("digest", () => {
  it("respects frequency and topics", () => { const now = Date.now(); expect(due("daily", new Date(now - 3_600_000), now)).toBe(false); expect(due("daily", new Date(now - 86_400_000), now)).toBe(true); expect(wants(["patch"], "patch")).toBe(true); expect(wants(["patch"], "event")).toBe(false); });
});
