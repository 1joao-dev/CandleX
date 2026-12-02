import type { Candle } from './engine';

export type Crop = { x: number; y: number; width: number; height: number };
export type VisualScan = {
  candles: Candle[];
  detected: number;
  green: number;
  red: number;
  quality: 'good' | 'weak' | 'none';
  message: string;
};

/**
 * Estimates candle geometry from a user-selected screen crop.
 * It does not read Quotex internals or recover broker tick prices.
 * Values are normalized visual coordinates and must never be represented as quotes.
 */
export function scanChartPixels(
  image: ImageData,
  crop: Crop,
  candleIntervalSeconds = 5,
  now = Date.now(),
): VisualScan {
  const { width, height, data } = image;
  const columns: Array<{ minY: number; maxY: number; green: number; red: number; rows: Map<number, number> }> = [];
  const xStart = Math.max(0, Math.floor(crop.x * width));
  const xEnd = Math.min(width, Math.floor((crop.x + crop.width) * width));
  const yStart = Math.max(0, Math.floor(crop.y * height));
  const yEnd = Math.min(height, Math.floor((crop.y + crop.height) * height));
  if (xEnd - xStart < 80 || yEnd - yStart < 50) {
    return { candles: [], detected: 0, green: 0, red: 0, quality: 'none', message: 'Selecione uma área maior contendo os candles.' };
  }

  for (let x = xStart; x < xEnd; x++) {
    let minY = yEnd;
    let maxY = yStart;
    let green = 0;
    let red = 0;
    const rows = new Map<number, number>();
    for (let y = yStart; y < yEnd; y++) {
      const index = (y * width + x) * 4;
      const r = data[index], g = data[index + 1], b = data[index + 2];
      const isGreen = g > 85 && g > r * 1.22 && g > b * 1.04;
      const isRed = r > 115 && r > g * 1.24 && r > b * 1.12;
      if (!isGreen && !isRed) continue;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      if (isGreen) green++;
      if (isRed) red++;
      rows.set(y, (rows.get(y) ?? 0) + 1);
    }
    columns.push({ minY, maxY, green, red, rows });
  }

  const active = columns.map((column, index) => ({
    ...column,
    x: xStart + index,
    active: column.green + column.red >= 2,
  }));
  const groups: typeof active[] = [];
  let current: typeof active = [];
  let lastX = -10;
  for (const column of active) {
    if (column.active) {
      if (column.x - lastX > 3 && current.length) {
        groups.push(current);
        current = [];
      }
      current.push(column);
      lastX = column.x;
    } else if (current.length && column.x - lastX > 3) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);

  const validGroups = groups.filter(group => group.length <= 18 && group.length >= 1 &&
    group.reduce((sum, col) => sum + col.green + col.red, 0) >= 5);
  const selected = validGroups.slice(-80);
  const candles: Candle[] = selected.map((group, index) => {
    const top = Math.min(...group.map(col => col.minY));
    const bottom = Math.max(...group.map(col => col.maxY));
    const green = group.reduce((sum, col) => sum + col.green, 0);
    const red = group.reduce((sum, col) => sum + col.red, 0);
    const bullish = green >= red;
    const bodyTop = Math.min(...group.flatMap(col => [...col.rows.entries()].filter(([, count]) => count >= 2).map(([y]) => y)), top);
    const bodyBottom = Math.max(...group.flatMap(col => [...col.rows.entries()].filter(([, count]) => count >= 2).map(([y]) => y)), bottom);
    const center = (bodyTop + bodyBottom) / 2;
    const spread = Math.max(1, (bodyBottom - bodyTop) / 2);
    const open = bullish ? center + spread : center - spread;
    const close = bullish ? center - spread : center + spread;
    return {
      time: now - (selected.length - index) * candleIntervalSeconds * 1000,
      open: 1000 - open,
      high: 1000 - top,
      low: 1000 - bottom,
      close: 1000 - close,
      volume: green + red,
    };
  });

  const green = selected.filter(group => group.reduce((sum, col) => sum + col.green, 0) >= group.reduce((sum, col) => sum + col.red, 0)).length;
  const red = selected.length - green;
  const quality = selected.length >= 22 ? 'good' : selected.length >= 5 ? 'weak' : 'none';
  const message = quality === 'good'
    ? 'Candles visuais detectados. Valores normalizados por pixels, não são preços de mercado.'
    : quality === 'weak'
      ? 'Poucos candles identificados. Ajuste a região para incluir somente o gráfico.'
      : 'Nenhum candle confiável identificado. Verifique as cores e a região selecionada.';
  return { candles, detected: selected.length, green, red, quality, message };
}
