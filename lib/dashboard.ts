import { toLocalDay } from './local-time';

export type DashboardOrder = { created_at: string; status: string | null; total_amount: number; customer: string };
export type Range = 'day' | 'week' | 'month';
export type Point = { key: string; label: string; orders: number; revenue: number };

const DAY = 86_400_000;
const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const daysAgo = (now: Date, days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);

const totals = (orders: DashboardOrder[]) => {
  const revenue = orders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  return { orders: orders.length, revenue, customers: new Set(orders.map(({ customer }) => customer).filter(Boolean)).size, average: orders.length ? revenue / orders.length : 0 };
};

/** This period against the same length before it. Cancelled orders are not counted. */
export const summarize = (all: DashboardOrder[], range: Range, now = new Date()) => {
  const orders = all.filter(({ status }) => !/^cancell?ed$/i.test(status || ''));
  const days = { day: 1, week: 7, month: 30 }[range];
  const [from, before] = [daysAgo(now, days - 1), daysAgo(now, 2 * days - 1)];
  // Up to the same time of day, so half a day is not compared with a whole one.
  const beforeEnd = new Date(now.getTime() - days * DAY);
  const within = (start: Date, end: Date) => orders.filter(({ created_at: at }) => new Date(at) >= start && new Date(at) <= end);
  const current = within(from, now);

  const points = new Map<string, Point>();
  if (range === 'day') {
    for (let hour = 0; hour < 24; hour++) points.set(String(hour), { key: String(hour), label: `${String(hour).padStart(2, '0')}:00`, orders: 0, revenue: 0 });
  } else {
    for (let ago = days - 1; ago >= 0; ago--) {
      const date = daysAgo(now, ago);
      const key = toLocalDay(new Date(date.getTime() + DAY / 2));
      points.set(key, { key, label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), orders: 0, revenue: 0 });
    }
  }
  for (const order of current) {
    const at = new Date(order.created_at);
    const point = points.get(range === 'day' ? String(at.getHours()) : toLocalDay(at));
    if (!point) continue;
    point.orders += 1;
    point.revenue += Number(order.total_amount || 0);
  }
  return { now: totals(current), before: totals(within(before, beforeEnd)), today: within(startOf(now), now).length, points: [...points.values()] };
};

/** "+12%" or "−8%". Empty when there is nothing to compare with. */
export const changeText = (now: number, before: number) => {
  if (before <= 0) return '';
  const percent = Math.round(((now - before) / before) * 100);
  return `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${Math.abs(percent)}%`;
};
