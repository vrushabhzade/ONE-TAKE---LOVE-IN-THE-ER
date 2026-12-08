export const LAUNCH_EPOCH_DATE_KEY = '2026-12-08';

export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function parseUtcDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (Number.isNaN(dt.getTime())) return null;
  if (dt.toISOString().slice(0, 10) !== dateKey) return null;
  return dt;
}

export function getPreviousUtcDateKey(dateKey: string): string {
  const dt = parseUtcDateKey(dateKey);
  if (!dt) return dateKey;
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenUtcDateKeys(
  fromDateKey: string,
  toDateKey: string
): number {
  const from = parseUtcDateKey(fromDateKey);
  const to = parseUtcDateKey(toDateKey);
  if (!from || !to) return 0;
  const msPerDay = 86_400_000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function getSceneIndexForDateKey(
  dateKey: string,
  levelCount: number
): number {
  if (levelCount <= 0) return 0;
  const diff = daysBetweenUtcDateKeys(LAUNCH_EPOCH_DATE_KEY, dateKey);
  return ((diff % levelCount) + levelCount) % levelCount;
}

export function msUntilNextUtcMidnight(now: Date = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnight - now.getTime());
}

export function formatUtcCountdown(now: Date = new Date()): string {
  const ms = msUntilNextUtcMidnight(now);
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}
