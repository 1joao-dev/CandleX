declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: "edge" };

const allowed = new Set(["EURUSD_otc", "GBPUSD_otc", "USDJPY_otc", "AUDUSD_otc", "BTCUSD_otc"]);

export default async function handler(request: Request): Promise<Response> {
  const key = process.env.OTCHARTS_API_KEY;
  if (!key) return new Response("event: error\ndata: {\"message\":\"OTCharts não configurado na Vercel.\"}\n\n", {
    status: 503, headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol") || "EURUSD_otc";
  if (!allowed.has(symbol)) return new Response("Ativo OTC não autorizado.", { status: 400 });
  try {
    const upstream = await fetch(`https://otcharts.com/v1/stream?venue=quotex&symbol=${encodeURIComponent(symbol)}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: "text/event-stream" },
    });
    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text();
      return new Response(`event: error\ndata: ${JSON.stringify({ status: upstream.status, message: detail.slice(0, 240) })}\n\n`, {
        status: upstream.status, headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
      });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return new Response(`event: error\ndata: ${JSON.stringify({ message: "Falha ao conectar ao stream OTC." })}\n\n`, {
      status: 502, headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  }
}
