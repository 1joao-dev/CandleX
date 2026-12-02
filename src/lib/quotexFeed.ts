import type { Candle } from "./engine";

export type QuotexFeedState = "connecting" | "live" | "stale" | "closed" | "error" | "unsupported";
export type QuotexSnapshot = {
  state: QuotexFeedState;
  symbol: string;
  candles: Candle[];
  latestPrice: number | null;
  lastQuoteAt: number | null;
  message: string;
};

type ProviderCandle = { time: number; open: number; high: number; low: number; close: number; volume?: number };
type ProviderTick = { time: number; price: number; symbol?: string };

const asMs = (time: number) => time < 1e12 ? time * 1000 : time;

export function createQuotexFeed(
  symbol: string,
  onSnapshot: (snapshot: QuotexSnapshot) => void,
): { stop: () => void } {
  let stopped = false;
  let candles: Candle[] = [];
  let latestPrice: number | null = null;
  let lastQuoteAt: number | null = null;
  let state: QuotexFeedState = "connecting";
  let staleTimer = 0;
  let source: EventSource | null = null;

  const publish = (message: string) => onSnapshot({
    state, symbol, candles: [...candles], latestPrice, lastQuoteAt, message,
  });

  const acceptTick = (tick: ProviderTick) => {
    const price = Number(tick.price);
    const time = asMs(Number(tick.time));
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(time)) return;
    const bucket = Math.floor(time / 5000) * 5000;
    const last = candles[candles.length - 1];
    if (!last || bucket > last.time) {
      candles = [...candles, { time: bucket, open: price, high: price, low: price, close: price, volume: 1 }].slice(-500);
    } else if (bucket === last.time) {
      candles = [...candles.slice(0, -1), {
        ...last, high: Math.max(last.high, price), low: Math.min(last.low, price),
        close: price, volume: last.volume + 1,
      }];
    } else {
      return;
    }
    latestPrice = price;
    lastQuoteAt = time;
    state = "live";
    publish("Cotações OTC ao vivo recebidas da fonte independente.");
  };

  const start = async () => {
    publish("Carregando candles OTC históricos...");
    try {
      const response = await fetch(`/api/quotex-candles?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `Histórico OTC indisponível (${response.status}).`);
      const rows: ProviderCandle[] = Array.isArray(payload.candles) ? payload.candles : [];
      candles = rows.map(row => ({
        time: asMs(Number(row.time)), open: Number(row.open), high: Number(row.high),
        low: Number(row.low), close: Number(row.close), volume: Number(row.volume ?? 0),
      })).filter(c => Number.isFinite(c.time) && [c.open,c.high,c.low,c.close].every(v => Number.isFinite(v) && v > 0)).slice(-500);
      const last = candles[candles.length - 1];
      if (last) latestPrice = last.close;
      publish("Histórico carregado. Abrindo stream ao vivo...");
    } catch (error) {
      state = "error";
      publish(error instanceof Error ? error.message : "Falha ao carregar dados OTC.");
      return;
    }

    source = new EventSource(`/api/quotex-stream?symbol=${encodeURIComponent(symbol)}`);
    source.addEventListener("connected", () => {
      if (!stopped) { state = "connecting"; publish("Stream OTC conectado; aguardando primeiro tick."); }
    });
    source.addEventListener("tick", event => {
      if (stopped) return;
      try { acceptTick(JSON.parse((event as MessageEvent).data) as ProviderTick); }
      catch { /* Ignore malformed provider events. */ }
    });
    source.addEventListener("closed", () => {
      state = "closed";
      publish("Este ativo OTC está fechado ou sem cotação neste momento.");
    });
    source.addEventListener("error", event => {
      if (stopped) return;
      const detail = (event as MessageEvent).data;
      state = "error";
      let message = "O stream OTC foi interrompido. Tentando reconectar...";
      try { if (detail) message = JSON.parse(detail).message || message; } catch { /* Keep fallback. */ }
      publish(message);
    });
    source.onerror = () => {
      if (!stopped && state !== "error") {
        state = "stale";
        publish("Conexão OTC instável. O navegador tentará reconectar; sinais ficam bloqueados.");
      }
    };
    staleTimer = window.setInterval(() => {
      if (!lastQuoteAt || Date.now() - lastQuoteAt > 10000) {
        state = "stale";
        publish("Sem tick OTC recente. Sinais bloqueados até a cotação voltar.");
      }
    }, 2000);
  };

  void start();
  return { stop: () => { stopped = true; source?.close(); window.clearInterval(staleTimer); } };
}
