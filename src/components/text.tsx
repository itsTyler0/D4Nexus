import { Fragment, type ReactNode } from "react";

/** Renders `<n>` (number) and `<k>` (keyword) markers from the game-text parser. */
export function GameText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/<(n|k)>([\s\S]*?)<\/\1>/g)) {
    parts.push(text.slice(last, m.index).replace(/<\/?[nk]>/g, ""));
    const inner = m[2].replace(/<\/?[nk]>/g, "");
    parts.push(m[1] === "n" ? (inner.startsWith("—") ? <span key={m.index} title="This value could not be read from the game data" className="text-dust">{inner}</span> : <span key={m.index} className="num text-r-magic">{inner}</span>) : <span key={m.index} className="text-bone">{inner}</span>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last).replace(/<\/?[nk]>/g, ""));
  return <span className="whitespace-pre-line">{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</span>;
}
export const plain = (t: string) => t.replace(/<\/?[nk]>/g, "");
