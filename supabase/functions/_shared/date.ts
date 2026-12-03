export function getCalendarDate(timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getDayNumber(today: string, startDate: string): number {
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
  const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const startUtc = Date.UTC(startYear, startMonth - 1, startDay);
  return Math.floor((todayUtc - startUtc) / 86_400_000) + 1;
}
