export function calculatePriceChange(currentPrice: number, previousPrice: number): number {
  if (previousPrice === 0) return 0;
  return (currentPrice - previousPrice) / previousPrice;
}

export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0;
  return (value / total) * 100;
}

export function roundToDecimals(value: number, decimals: number = 4): number {
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

export function formatCurrency(amount: number, decimals: number = 4): string {
  return `$${amount.toFixed(decimals)}`;
}

export function formatPercentage(value: number, decimals: number = 2): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${(value * 100).toFixed(decimals)}%`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function calculateSpread(bid: number, ask: number): number {
  return ask - bid;
}

export function calculateSpreadPercentage(bid: number, ask: number): number {
  const mid = (bid + ask) / 2;
  if (mid === 0) return 0;
  return calculateSpread(bid, ask) / mid;
}

export function isValidPrice(price: number): boolean {
  return !isNaN(price) && isFinite(price) && price > 0 && price <= 1;
}

export function calculateImpliedProbability(price: number): number {
  return clamp(price, 0, 1);
}

export function calculateEdge(theoreticalPrice: number, marketPrice: number): number {
  return theoreticalPrice - marketPrice;
}