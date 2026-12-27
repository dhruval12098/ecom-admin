/** A saved moment as the text a date-and-time field shows: the time on this computer's clock. */
export const toLocalInput = (value?: string | null) => {
  const date = new Date(value || '');
  return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/** The day on this computer's clock, as 2026-12-31. An order placed just after midnight belongs to the new day. */
export const toLocalDay = (value: string | number | Date = new Date()) => toLocalInput(new Date(value).toISOString()).slice(0, 10);
