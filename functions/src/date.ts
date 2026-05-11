export function formatDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCarryoverInvoiceDate(
  mesReferencia: string,
  vencimentoPadrao: number = 10
): string {
  const [ano, mes] = mesReferencia.split('-').map(Number);

  if (!ano || !mes) {
    throw new Error(`Mes de referencia invalido: ${mesReferencia}`);
  }

  return formatDateOnly(new Date(ano, mes, vencimentoPadrao));
}
