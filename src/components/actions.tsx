"use client";
import { Check, Heart, ListPlus, Share2 } from "lucide-react";
import { useState } from "react";
import { toggleFavorite, toggleOwned, toggleWish, useTracker, type Tracker } from "@/lib/client/store";

export function FavoriteButton({ kind, id, name, compact }: { kind: keyof Tracker["favorites"]; id: string; name: string; compact?: boolean }) {
  const on = useTracker().favorites[kind].includes(id);
  return <button className={`btn ${compact ? "!px-2" : ""}`} aria-pressed={on} aria-label={`${on ? "Remove" : "Add"} ${name} ${on ? "from" : "to"} favorites`} onClick={(e) => { e.preventDefault(); toggleFavorite(kind, id); }}><Heart className={`size-4 ${on ? "fill-[#c9414c] text-[#c9414c]" : ""}`} />{!compact && (on ? "Favorited" : "Favorite")}</button>;
}
export function OwnedButton({ id, name }: { id: string; name: string }) {
  const on = useTracker().owned.includes(id);
  return <button className={`btn ${on ? "!border-[#4d6b46] text-ok" : ""}`} aria-pressed={on} aria-label={`${name}: ${on ? "owned" : "mark as owned"}`} onClick={() => toggleOwned(id)}><Check className="size-4" />{on ? "Owned" : "Mark owned"}</button>;
}
export function WishButton({ id }: { id: string }) {
  const on = useTracker().wishlist.includes(id);
  return <button className="btn" aria-pressed={on} onClick={() => toggleWish(id)}><ListPlus className="size-4" />{on ? "On your wishlist" : "Add to wishlist"}</button>;
}
export function OwnedCheck({ id, name, onChange, checked }: { id: string; name: string; checked?: boolean; onChange?: () => void }) {
  const t = useTracker();
  const on = checked ?? t.owned.includes(id);
  return <label className="grid size-8 shrink-0 cursor-pointer place-items-center"><input type="checkbox" className="size-[1.15rem] accent-[#7da173]" checked={on} aria-label={`I have ${name}`} onChange={onChange ?? (() => toggleOwned(id))} /></label>;
}
export function ShareButton({ title }: { title: string }) {
  const [done, setDone] = useState("");
  return <button className="btn" onClick={async () => {
    const url = window.location.href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); setDone("Link copied"); }
    } catch (e) { if ((e as Error).name !== "AbortError") setDone("Copy the address bar link"); }
    setTimeout(() => setDone(""), 2200);
  }}><Share2 className="size-4" /><span aria-live="polite">{done || "Share"}</span></button>;
}
