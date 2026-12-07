/**
 * Technical indicators, exactly as the original computed them (legacy/index.html 4513-4549).
 * Note: RSI pushes 50 for the first point, nothing until `period`, then uses cumulative totals.
 */

export function calculateSMA(prices: number[], period = 20): (number | null)[] {
  const sma: (number | null)[] = [];
  for (let i = 0; i < prices.length; i++) {
    if (i < period - 1) {
      sma.push(null);
    } else {
      const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }
  }
  return sma;
}

export function calculateRSI(prices: number[], period = 14): number[] {
  const rsi: number[] = [];
  let gains = 0;
  let losses = 0;
  for (let i = 0; i < prices.length; i++) {
    if (i === 0) {
      rsi.push(50);
    } else {
      const diff = prices[i] - prices[i - 1];
      if (diff > 0) gains += diff;
      else losses += Math.abs(diff);

      if (i >= period) {
        const rs = gains / period / (losses / period);
        rsi.push(100 - 100 / (1 + rs));
      }
    }
  }
  return rsi;
}

/** Last RSI value rounded like the original (`toFixed(0)`, a string). */
export function latestRsi(prices: number[]): string {
  const rsi = calculateRSI(prices);
  return rsi[rsi.length - 1].toFixed(0);
}
