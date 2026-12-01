export type Tick = { timestamp: number; price: number; };
export type Candle = {
  time: number; open: number; high: number; low: number; close: number; volume: number;
};
export type Signal = {
  direction: 'CALL' | 'PUT' | 'AGUARDAR';
  confidence: number;
  reason: string;
  rsi: number | null;
  emaFast: number | null;
  emaSlow: number | null;
  momentum: number | null;
  updatedAt: number | null;
};

const numberValue = (value: string) => {
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  return Number(normalized);
};

function parseTimestamp(value: string): number {
  const raw = value.trim();
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && raw !== '') {
    return numeric < 1e12 ? numeric * 1000 : numeric;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : NaN;
}

/**
 * Accepts tick CSV (timestamp,price) or OHLC CSV
 * (timestamp,open,high,low,close[,volume]).
 * Header names are detected when present.
 */
export function parseMarketCsv(text: string): { ticks: Tick[]; errors: string[] } {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) return { ticks: [], errors: ['O CSV precisa conter cabeçalho e pelo menos uma linha de dados.'] };

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const first = lines[0].split(delimiter).map(v => v.trim().toLowerCase().replaceAll('"', ''));
  const hasHeader = first.some(v => /time|date|timestamp|price|close|open/.test(v));
  const rows = hasHeader ? lines.slice(1) : lines;
  const headers = hasHeader ? first : [];
  const findIndex = (names: string[], fallback: number) => {
    const idx = headers.findIndex(h => names.some(name => h === name || h.includes(name)));
    return idx >= 0 ? idx : fallback;
  };
  const timeIndex = findIndex(['timestamp', 'datetime', 'date', 'time'], 0);
  const priceIndex = findIndex(['price', 'close', 'last', 'bid'], 1);
  const closeIndex = findIndex(['close'], 4);
  const openIndex = findIndex(['open'], 1);
  const highIndex = findIndex(['high'], 2);
  const lowIndex = findIndex(['low'], 3);
  const isOhlc = hasHeader && headers.some(h => h === 'close') && headers.some(h => h === 'open');
  const ticks: Tick[] = [];
  const errors: string[] = [];

  rows.forEach((line, index) => {
    const cols = line.split(delimiter).map(v => v.trim().replaceAll('"', ''));
    const timestamp = parseTimestamp(cols[timeIndex] ?? '');
    let price = numberValue(cols[isOhlc ? closeIndex : priceIndex] ?? '');
    if (isOhlc) {
      const open = numberValue(cols[openIndex] ?? '');
      const high = numberValue(cols[highIndex] ?? '');
      const low = numberValue(cols[lowIndex] ?? '');
      if (![open, high, low, price].every(Number.isFinite) || high < low) {
        errors.push(`Linha ${index + (hasHeader ? 2 : 1)}: OHLC inválido.`);
        return;
      }
      // OHLC files are represented by four ordered samples within their source bar.
      const barTime = timestamp;
      [open, high, low, price].forEach((p, sample) => ticks.push({
        timestamp: barTime + sample,
        price: p,
      }));
      return;
    }
    if (!Number.isFinite(timestamp) || !Number.isFinite(price) || price <= 0) {
      errors.push(`Linha ${index + (hasHeader ? 2 : 1)}: horário ou preço inválido.`);
      return;
    }
    ticks.push({ timestamp, price });
  });

  ticks.sort((a, b) => a.timestamp - b.timestamp);
  if (ticks.length < 2) errors.push('Não há dados suficientes para formar candles.');
  return { ticks, errors: errors.slice(0, 8) };
}

export function buildCandles(ticks: Tick[], intervalSeconds: number): Candle[] {
  const intervalMs = intervalSeconds * 1000;
  const buckets = new Map<number, Candle>();
  for (const tick of ticks) {
    const time = Math.floor(tick.timestamp / intervalMs) * intervalMs;
    const current = buckets.get(time);
    if (!current) {
      buckets.set(time, { time, open: tick.price, high: tick.price, low: tick.price, close: tick.price, volume: 1 });
    } else {
      current.high = Math.max(current.high, tick.price);
      current.low = Math.min(current.low, tick.price);
      current.close = tick.price;
      current.volume += 1;
    }
  }
  return [...buckets.values()].sort((a, b) => a.time - b.time);
}

function ema(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const multiplier = 2 / (period + 1);
  let result = values.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  for (let i = period; i < values.length; i++) result = (values[i] - result) * multiplier + result;
  return result;
}

function rsi(values: number[], period = 14): number | null {
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const delta = values[i] - values[i - 1];
    if (delta > 0) gains += delta;
    else losses -= delta;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < values.length; i++) {
    const delta = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(delta, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-delta, 0)) / period;
  }
  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

export function analyzeCandles(candles: Candle[]): Signal {
  const closes = candles.map(c => c.close);
  const fast = ema(closes, 9);
  const slow = ema(closes, 21);
  const relativeStrength = rsi(closes);
  const recent = closes.length >= 4 ? closes[closes.length - 1] - closes[closes.length - 4] : null;
  const empty: Signal = {
    direction: 'AGUARDAR', confidence: 0,
    reason: 'Importe pelo menos 22 candles válidos para iniciar a leitura técnica.',
    rsi: relativeStrength, emaFast: fast, emaSlow: slow, momentum: recent,
    updatedAt: candles.length ? candles[candles.length - 1].time : null,
  };
  if (candles.length < 22 || fast === null || slow === null || relativeStrength === null || recent === null) return empty;

  const bullishTrend = fast > slow;
  const bearishTrend = fast < slow;
  const bullishMomentum = recent > 0;
  const bearishMomentum = recent < 0;
  const bullishRsi = relativeStrength >= 50 && relativeStrength <= 68;
  const bearishRsi = relativeStrength >= 32 && relativeStrength < 50;
  const last = candles[candles.length - 1];
  const previous = candles[candles.length - 2];
  const bullishCandle = last.close > last.open && last.close > previous.close;
  const bearishCandle = last.close < last.open && last.close < previous.close;

  const callScore = [bullishTrend, bullishMomentum, bullishRsi, bullishCandle].filter(Boolean).length;
  const putScore = [bearishTrend, bearishMomentum, bearishRsi, bearishCandle].filter(Boolean).length;
  if (callScore >= 3 && callScore > putScore) {
    return { ...empty, direction: 'CALL', confidence: 55 + callScore * 8,
      reason: 'Confluência de tendência, momentum, RSI e comportamento do candle favorece alta.' };
  }
  if (putScore >= 3 && putScore > callScore) {
    return { ...empty, direction: 'PUT', confidence: 55 + putScore * 8,
      reason: 'Confluência de tendência, momentum, RSI e comportamento do candle favorece baixa.' };
  }
  return { ...empty, reason: 'Confluência insuficiente ou indicadores divergentes. Aguardar nova formação.' };
}
