/* GST on stays, for hosts who have the GST add-on. Rates from 22 September 2025: 5% without input tax
 * credit where a unit costs up to Rs 7,500 a night, 18% above that. */

export const GST_SLAB = 7_500;
export const GST_LOW_RATE = 0.05;
export const GST_HIGH_RATE = 0.18;

export const gstRateFor = (valuePerNight: number): number => (valuePerNight <= GST_SLAB ? GST_LOW_RATE : GST_HIGH_RATE);

/** GST added on top of a stay. Each night takes the rate for its own value, with the cleaning fee spread over the nights. */
export function gstOnNights(nightPrices: number[], cleaningFee: number): number {
  if (nightPrices.length === 0) return 0;
  const share = cleaningFee / nightPrices.length;
  return Math.round(nightPrices.reduce((sum, price) => sum + (price + share) * gstRateFor(price + share), 0));
}

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const cleanGstin = (raw: string): string => raw.replace(/\s+/g, "").toUpperCase();
export const isGstin = (value: string): boolean => GSTIN.test(value);
