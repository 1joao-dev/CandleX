declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: "edge" };

const allowed = new Set(["EURUSD_otc", "GBPUSD_otc", "USDJPY_otc", "AUDUSD_otc", "BTCUSD_otc"]);

export default async function handler(request: Request): Promise<Response> {
  const key = process.env.OTCHARTS_API_KEY;
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (!key) return new Response(JSON.stringify({ error: "OTCharts ainda não configurado. Adicione OTCHARTS_API_KEY na Vercel." }), { status: 503, headers });
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol") || "EURUSD_otc";
  if (!allowed.has(symbol)) return new Response(JSON.stringify({ error: "Ativo OTC não autorizado." }), { status: 400, headers });
  try {
    const upstream = await fetch(`https://otcharts.com/v1/candles?venue=quotex&symbol=${encodeURIComponent(symbol)}&tf=5&limit=300`, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
    const body = await upstream.text();
    return new Response(body, { status: upstream.status, headers });
  } catch {
    return new Response(JSON.stringify({ error: "Não foi possível consultar o histórico OTC." }), { status: 502, headers });
  }
}
