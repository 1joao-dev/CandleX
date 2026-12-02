declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: "edge" };

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function signature(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return toBase64Url(new Uint8Array(signed));
}

function cookieValue(request: Request, name: string) {
  return (request.headers.get("cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="))?.slice(name.length + 1) || "";
}

export default async function handler(request: Request): Promise<Response> {
  const password = process.env.CANDLEX_ACCESS_PASSWORD;
  const secret = process.env.CANDLEX_SESSION_SECRET;
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (!password || !secret) {
    return new Response(JSON.stringify({ configured: false, authenticated: false }), { status: 200, headers });
  }

  if (request.method === "GET") {
    const token = cookieValue(request, "candlex_session");
    const [expires, supplied] = token.split(".");
    if (!expires || !supplied || !/^\d+$/.test(expires) || Number(expires) < Date.now()) {
      return new Response(JSON.stringify({ configured: true, authenticated: false }), { status: 200, headers });
    }
    const expected = await signature(expires, secret);
    const valid = supplied.length === expected.length && supplied === expected;
    return new Response(JSON.stringify({ configured: true, authenticated: valid }), { status: 200, headers });
  }

  if (request.method === "DELETE") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...headers, "Set-Cookie": "candlex_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" },
    });
  }

  if (request.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido." }), { status: 405, headers });

  let body: { password?: string };
  try { body = await request.json(); } catch { return new Response(JSON.stringify({ error: "Requisição inválida." }), { status: 400, headers }); }
  if (!body.password || body.password !== password) {
    return new Response(JSON.stringify({ error: "Senha incorreta." }), { status: 401, headers });
  }

  const expires = String(Date.now() + 1000 * 60 * 60 * 24 * 7);
  const signed = await signature(expires, secret);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      ...headers,
      "Set-Cookie": `candlex_session=${expires}.${signed}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,
    },
  });
}
