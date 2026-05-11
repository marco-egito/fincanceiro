const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(date: string): Date {
  const match = ISO_DATE_PATTERN.exec(date);
  if (!match) {
    throw new Error(`Data invalida no formato ISO: ${date}`);
  }

  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIsoDate(): string {
  return formatIsoDate(new Date());
}

export function addMonthsToIsoDate(date: string, months: number): string {
  const baseDate = parseIsoDate(date);
  const nextDate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth() + months,
    baseDate.getDate()
  );

  return formatIsoDate(nextDate);
}

export function formatIsoDateForDisplay(
  date: string,
  options?: Intl.DateTimeFormatOptions
): string {
  return parseIsoDate(date).toLocaleDateString('pt-BR', options);
}

export function compareIsoDates(left: string, right: string): number {
  return parseIsoDate(left).getTime() - parseIsoDate(right).getTime();
}
