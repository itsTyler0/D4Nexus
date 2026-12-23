import { ActionForm } from "@/components/admin";
import { CATEGORY } from "@/components/news-list";
import { fmtDate, Out, Section } from "@/components/ui";
import { requireAdmin } from "@/lib/server/auth";
import { getNews } from "@/lib/server/news";
import { saveNews } from "../../actions";
export default async function Page() {
  await requireAdmin();
  const { articles } = await getNews();
  return <Section title="News"><p className="-mt-2 mb-3 text-ash">Saving an article marks it reviewed, so the feed won&apos;t overwrite your summary.</p><ul className="space-y-2">{articles.slice(0, 60).map((a) => <li key={a.id}><details className="panel p-4"><summary><span className="font-medium">{a.title}</span> <span className="text-sm text-ash">{fmtDate(a.publishedAt)}, {a.links.length} linked entries</span></summary><ActionForm action={saveNews} className="mt-3 max-w-2xl space-y-3"><input type="hidden" name="id" value={a.id} /><label className="block text-sm text-ash">Title<input className="field mt-1" name="title" defaultValue={a.title} /></label><label className="block text-sm text-ash">Summary, in our own words<textarea className="field mt-1 h-20" name="summary" defaultValue={a.summary} /></label><label className="block text-sm text-ash">Key points, one per line<textarea className="field mt-1 h-24" name="points" defaultValue={a.keyPoints.join("\n")} /></label><label className="block text-sm text-ash">Category<select className="field mt-1" name="category" defaultValue={a.category}>{Object.entries(CATEGORY).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><label className="flex items-center gap-2"><input type="checkbox" name="major" defaultChecked={a.major} className="size-4" />Show in the site banner</label><label className="flex items-center gap-2"><input type="checkbox" name="links" className="size-4" />I checked the linked entries</label><div className="flex items-center gap-4"><button className="btn btn-main">Save</button><Out href={a.url}>Original</Out></div></ActionForm></details></li>)}</ul></Section>;
}
