import { HubConnectionBuilder, HubConnectionState, type HubConnection } from '@microsoft/signalr';
import type { Tick } from './engine';

export type FeedState = 'connecting' | 'live' | 'stale' | 'closed' | 'error' | 'unsupported';

export type FeedSnapshot = {
  state: FeedState;
  ticks: Tick[];
  symbol: string;
  source: string;
  message: string;
  lastQuoteAt: number | null;
  bid: number | null;
  ask: number | null;
  spread: number | null;
};

type ProviderTick = {
  symbol?: string;
  bid?: number;
  ask?: number;
  mid?: number;
  spread?: number;
  timestamp?: string;
  marketState?: string;
  stale?: boolean;
  quoteAgeSeconds?: number;
  source?: string;
};

function normalizeTick(value: ProviderTick): { tick: Tick; raw: ProviderTick } | null {
  const price = Number(value.mid ?? ((Number(value.bid) + Number(value.ask)) / 2));
  const timestamp = Date.parse(String(value.timestamp ?? ''));
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(timestamp)) return null;
  return { tick: { timestamp, price }, raw: value };
}

export function createBiquoteFeed(
  symbol: string,
  onSnapshot: (snapshot: FeedSnapshot) => void,
): { stop: () => Promise<void> } {
  let stopped = false;
  let connection: HubConnection | null = null;
  let ticks: Tick[] = [];
  let lastRaw: ProviderTick | null = null;
  let staleTimer: number | undefined;

  const publish = (state: FeedState, message: string) => {
    const normalized = lastRaw ? normalizeTick(lastRaw) : null;
    const age = normalized ? (Date.now() - normalized.tick.timestamp) / 1000 : Infinity;
    const effectiveState = state === 'live' && (lastRaw?.marketState === 'closed')
      ? 'closed'
      : state === 'live' && (lastRaw?.stale || age > 10)
        ? 'stale'
        : state;
    onSnapshot({
      state: effectiveState,
      ticks: [...ticks],
      symbol,
      source: lastRaw?.source ?? 'biquote / feed Forex independente',
      message: effectiveState === 'closed'
        ? 'Mercado fechado: exibindo apenas a última cotação conhecida.'
        : effectiveState === 'stale'
          ? 'Cotação atrasada. O motor de oportunidades está bloqueado.'
          : message,
      lastQuoteAt: normalized?.tick.timestamp ?? null,
      bid: Number.isFinite(Number(lastRaw?.bid)) ? Number(lastRaw?.bid) : null,
      ask: Number.isFinite(Number(lastRaw?.ask)) ? Number(lastRaw?.ask) : null,
      spread: Number.isFinite(Number(lastRaw?.spread)) ? Number(lastRaw?.spread) : null,
    });
  };

  const accept = (raw: ProviderTick) => {
    if (stopped || raw.symbol?.toUpperCase() !== symbol.toUpperCase()) return;
    lastRaw = raw;
    const normalized = normalizeTick(raw);
    if (!normalized) return;
    const previous = ticks[ticks.length - 1];
    if (!previous || normalized.tick.timestamp > previous.timestamp) {
      ticks = [...ticks, normalized.tick].slice(-12000);
    }
    publish('live', 'Streaming de cotações conectado.');
  };

  const start = async () => {
    publish('connecting', 'Conectando ao feed Forex independente...');
    try {
      // Warm the 5-second chart with recent ticks before subscribing to the live stream.
      const historyResponse = await fetch(`https://biquote.io/api/${encodeURIComponent(symbol)}/history?count=1000`);
      if (historyResponse.ok) {
        const historyData: unknown = await historyResponse.json();
        const rows = Array.isArray(historyData)
          ? historyData
          : (historyData as { ticks?: ProviderTick[]; items?: ProviderTick[] }).ticks
            ?? (historyData as { items?: ProviderTick[] }).items
            ?? [];
        ticks = (rows as ProviderTick[])
          .map(normalizeTick)
          .filter((item): item is { tick: Tick; raw: ProviderTick } => item !== null)
          .map(item => item.tick)
          .sort((a,b) => a.timestamp-b.timestamp)
          .slice(-12000);
        const newest = (rows as ProviderTick[]).map(normalizeTick).filter(Boolean).sort((a,b)=>b!.tick.timestamp-a!.tick.timestamp)[0];
        if (newest) lastRaw = newest.raw;
      }

      connection = new HubConnectionBuilder()
        .withUrl('https://biquote.io/hubs/tick')
        .withAutomaticReconnect()
        .build();

      connection.on('ReceiveTick', (raw: ProviderTick) => accept(raw));
      connection.onreconnecting(() => publish('connecting', 'Reconectando ao feed...'));
      connection.onreconnected(async () => {
        if (connection?.state === HubConnectionState.Connected) {
          await connection.invoke('Subscribe', [symbol]);
          publish('live', 'Streaming restabelecido.');
        }
      });
      connection.onclose(() => {
        if (!stopped) publish('error', 'Conexão encerrada. Tente reconectar.');
      });
      await connection.start();
      await connection.invoke('Subscribe', [symbol]);
      publish('live', 'Feed conectado. Aguardando cotações ao vivo.');
      staleTimer = window.setInterval(() => {
        if (!stopped) publish('live', 'Monitorando atualização das cotações...');
      }, 2000);
    } catch (error) {
      publish('error', error instanceof Error ? error.message : 'Não foi possível conectar ao provedor.');
    }
  };

  void start();

  return {
    stop: async () => {
      stopped = true;
      if (staleTimer !== undefined) window.clearInterval(staleTimer);
      if (connection && connection.state !== HubConnectionState.Disconnected) {
        try { await connection.invoke('Unsubscribe', [symbol]); } catch { /* connection may already be gone */ }
        await connection.stop();
      }
    },
  };
}
