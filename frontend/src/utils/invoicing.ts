import type { InvoiceLineItem } from '../types';

export function roundTnd(value: number): number {
  return Math.round((Number(value) || 0) * 1000) / 1000;
}

export function computeLineNetHt(item: InvoiceLineItem): number {
  const qty = Math.max(0, Number(item.qty) || 0);
  const price = Math.max(0, Number(item.unitPriceHt) || 0);
  const discount = Math.min(100, Math.max(0, Number(item.discountPct) || 0));
  return roundTnd(qty * price * (1 - discount / 100));
}

export function computeLineTva(item: InvoiceLineItem): number {
  const netHt = computeLineNetHt(item);
  const rate = Math.max(0, Number(item.tvaRate) || 0);
  return roundTnd((netHt * rate) / 100);
}

export function computeLineTtc(item: InvoiceLineItem): number {
  return roundTnd(computeLineNetHt(item) + computeLineTva(item));
}

export function computeDocumentTotals(
  items: InvoiceLineItem[],
  timbreFiscal = 0
): {
  totalHt: number;
  totalTva: number;
  timbreFiscal: number;
  totalTtc: number;
  tvaBreakdown: { rate: number; baseHt: number; vatAmount: number }[];
} {
  let totalHt = 0;
  let totalTva = 0;
  const byRate = new Map<number, { baseHt: number; vatAmount: number }>();

  for (const item of items) {
    const lineHt = computeLineNetHt(item);
    const lineVat = computeLineTva(item);
    totalHt += lineHt;
    totalTva += lineVat;

    const rate = Number(item.tvaRate) || 0;
    const prev = byRate.get(rate) || { baseHt: 0, vatAmount: 0 };
    byRate.set(rate, {
      baseHt: roundTnd(prev.baseHt + lineHt),
      vatAmount: roundTnd(prev.vatAmount + lineVat),
    });
  }

  const cleanHt = roundTnd(totalHt);
  const cleanTva = roundTnd(totalTva);
  const cleanTimbre = roundTnd(Math.max(0, Number(timbreFiscal) || 0));
  const cleanTtc = roundTnd(cleanHt + cleanTva + cleanTimbre);

  const tvaBreakdown = Array.from(byRate.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([rate, vals]) => ({ rate, baseHt: vals.baseHt, vatAmount: vals.vatAmount }));

  return {
    totalHt: cleanHt,
    totalTva: cleanTva,
    timbreFiscal: cleanTimbre,
    totalTtc: cleanTtc,
    tvaBreakdown,
  };
}

export function formatInvoiceSeq(prefix: string, seq: number, year = 2026): string {
  return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
}
