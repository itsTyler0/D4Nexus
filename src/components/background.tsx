"use client";
import { BOSS_FALLBACK, CLASS_FOCUS, PAGE_BACKGROUND, type BackgroundId, type PageName } from "@/config/backgrounds";
import { artOf, type ArtType } from "@/lib/art";
import { useQuery } from "@/lib/client/query";
import { useTracker } from "@/lib/client/store";

/** Full-width artwork behind the top of a page. Only the active page's image is ever requested. */
export function Background({ art: id, focus = "50% 20%" }: { art: BackgroundId; focus?: string }) {
  const [type, name] = id.split(":") as [ArtType, string];
  const large = artOf(type, name, "wide"), small = artOf(type, name, "wide-sm");
  if (!large) return null;
  return (
    <div aria-hidden className="page-art" key={id}>
      {/* Pre-sized files with their own srcset, so the image optimizer has nothing to add. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={large.src} srcSet={small ? `${small.src} ${small.width}w, ${large.src} ${large.width}w` : undefined} sizes="(max-width: 40rem) 150vw, 100vw" width={large.width} height={large.height} alt="" fetchPriority="high" decoding="async" style={{ objectPosition: focus }} />
    </div>
  );
}
export const PageArt = ({ page }: { page: PageName }) => <Background {...PAGE_BACKGROUND[page]} />;
export const ClassArt = ({ id }: { id: string }) => <Background art={`class:${id}`} focus={CLASS_FOCUS[id]} />;
export const BossArt = ({ id }: { id: string }) => <Background art={artOf("boss", id, "wide") ? `boss:${id}` : BOSS_FALLBACK} />;
/** The build lists switch to a class's own artwork while that class is selected. */
export function BuildsArt({ page }: { page: "builds" | "leveling" }) {
  const cls = useQuery()[0].get("class") ?? "";
  return artOf("class", cls, "wide") ? <ClassArt id={cls} /> : <PageArt page={page} />;
}
/** News follows the season picked in the header, when that season has official key art. */
export function SeasonArt({ current }: { current: number }) {
  const { season } = useTracker();
  const id = [season, current].find((s) => s && artOf("season", String(s), "wide"));
  return id ? <Background art={`season:${id}`} focus="50% 25%" /> : <PageArt page="bosses" />;
}
