import { site } from "@/config/site";
export function Logo({ size = 28 }: { size?: number }) {
  return <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0"><path d={site.logoPath} fill="#c9414c" fillRule="evenodd" /></svg>;
}
