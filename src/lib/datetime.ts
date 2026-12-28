const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

export function getLocalPartsInTimeZone(
  date: Date,
  timeZone: string
): { weekday: string; hour: number; isoDate: string } {
  const tz = timeZone || "UTC";
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value || "";

    const weekday = get("weekday").toUpperCase().slice(0, 3);
    const hourNum = Number(get("hour")) % 24;
    const isoDate = `${get("year")}-${get("month")}-${get("day")}`;
    return { weekday, hour: hourNum, isoDate };
  } catch {
    return {
      weekday: DAY_NAMES[date.getUTCDay()],
      hour: date.getUTCHours(),
      isoDate: date.toISOString().slice(0, 10),
    };
  }
}

export function isWithinSendingWindow(params: {
  now: Date;
  timeZone: string;
  workingDays: string;
  sendingHoursStart: number;
  sendingHoursEnd: number;
  weekendBehavior: string;
}): boolean {
  const local = getLocalPartsInTimeZone(params.now, params.timeZone);
  const isWeekend = local.weekday === "SAT" || local.weekday === "SUN";
  if (isWeekend && params.weekendBehavior === "SKIP") {
    return false;
  }

  const allowedDays = params.workingDays
    .split(",")
    .map((d) => d.trim().toUpperCase())
    .filter(Boolean);
  if (allowedDays.length > 0 && !allowedDays.includes(local.weekday)) {
    return false;
  }

  return (
    local.hour >= params.sendingHoursStart &&
    local.hour < params.sendingHoursEnd
  );
}

export function formatDateForUser(
  date: Date | string,
  timeZone = "UTC",
  locale = "en-US"
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
