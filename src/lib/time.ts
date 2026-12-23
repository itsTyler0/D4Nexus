const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31_536_000], ["month", 2_592_000], ["day", 86_400], ["hour", 3600], ["minute", 60]];
export function ago(d: Date, now = Date.now()): string {
  const sec = Math.round((now - d.getTime()) / 1000);
  for (const [unit, size] of UNITS) if (sec >= size) return new Intl.RelativeTimeFormat("en-US", { numeric: "auto" }).format(-Math.floor(sec / size), unit);
  return "just now";
}
export const stamp = (d: Date) => `${new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(d)} UTC`;
