// All times are shown in Paris time (= Tunis time), in French.

export const TIME_ZONE = "Europe/Paris";

const timeFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
const timeSecFmt = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const dateTimeFmt = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** "02:13" */
export const formatTime = (d: Date) => timeFmt.format(d);
/** "02:13:07" */
export const formatTimeSec = (d: Date) => timeSecFmt.format(d);
/** "lun. 30 nov., 02:13" */
export const formatDateTime = (d: Date) => dateTimeFmt.format(d);
/** "lun. 30 nov., 02:13:07" (one occurrence, to the second) */
export const formatDateTimeSec = (d: Date) => `${formatDateTime(d).split(",")[0]}, ${formatTimeSec(d)}`;

/** "il y a 3 min", "il y a 2 h", "il y a 1 j" */
export function formatAgo(d: Date, now = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - d.getTime()) / 60_000));
  if (minutes < 1) return "à l’instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} j`;
}

const clockFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const longDayFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, day: "numeric", month: "long" });

/** Paris time of day as hours, e.g. 02:13 → 2.2167 (used to place incidents on the web). */
export function parisClock(d: Date): number {
  const [h, m] = clockFmt.format(d).split(":").map(Number);
  return h + m / 60;
}

/** "Aujourd’hui", "Hier" or "Le 28 novembre", in Paris time. */
export function dayWord(d: Date, now = new Date()): string {
  const day = dayFmt.format(d);
  if (day === dayFmt.format(now)) return "Aujourd’hui";
  if (day === dayFmt.format(new Date(now.getTime() - 86_400_000))) return "Hier";
  return `Le ${longDayFmt.format(d)}`;
}

/** UTC offset of Paris at a given instant, e.g. "+01:00". */
function parisOffset(at: Date): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const match = part?.match(/GMT([+-]\d{2}:\d{2})/);
  return match ? match[1] : "+00:00";
}

/** The instant of hh:mm, `daysAgo` days ago, in Paris time. */
export function parisDateAt(daysAgo: number, hours: number, minutes: number, seconds = 0, now = new Date()): Date {
  // "en-CA" formats as YYYY-MM-DD: the Paris calendar day `daysAgo` days ago.
  const ymd = dayFmt.format(new Date(now.getTime() - daysAgo * 86_400_000));
  const iso = `${ymd}T${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return new Date(`${iso}${parisOffset(new Date(`${iso}Z`))}`);
}

/** Start of today in Paris time. */
export const startOfParisDay = (daysAgo = 0, now = new Date()) => parisDateAt(daysAgo, 0, 0, 0, now);

const pad = (n: number) => String(n).padStart(2, "0");

export const LEVEL_LABEL = { error: "Erreur", warning: "Alerte", info: "Info" } as const;

