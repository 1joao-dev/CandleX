declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: "edge" };

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function safeEqual(left: string, right: string) {
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let mismatch = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) mismatch |= (a[i] || 0) ^ (b[i] || 0);
  return mismatch === 0;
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
  const ownerUsername = process.env.CANDLEX_OWNER_USERNAME || "";
  const password = process.env.CANDLEX_ACCESS_PASSWORD || "";
  const secret = process.env.CANDLEX_SESSION_SECRET || "";
  const configured = Boolean(ownerUsername && password && secret);
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };

  if (request.method === "GET") {
    if (!configured) return new Response(JSON.stringify({ configured: false, authenticated: false }), { status: 200, headers });
    const token = cookieValue(request, "candlex_session");
    const [expires, userToken, supplied] = token.split(".");
    const expectedUserToken = toBase64Url(encoder.encode(ownerUsername));
    if (!expires || !userToken || !supplied || !/^\d+$/.test(expires) || Number(expires) < Date.now() || !safeEqual(userToken, expectedUserToken)) {
      return new Response(JSON.stringify({ configured: true, authenticated: false }), { status: 200, headers });
    }
    const expected = await signature(`${expires}.${userToken}`, secret);
    const valid = safeEqual(supplied, expected);
    return new Response(JSON.stringify({ configured: true, authenticated: valid, username: valid ? ownerUsername : null, role: valid ? "owner" : null }), { status: 200, headers });
  }

  if (request.method === "DELETE") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...headers, "Set-Cookie": "candlex_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" },
    });
  }

  if (request.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido." }), { status: 405, headers });
  if (!configured) return new Response(JSON.stringify({ error: "Acesso do proprietário ainda não foi configurado." }), { status: 503, headers });

  let body: { username?: string; password?: string };
  try { body = await request.json(); } catch { return new Response(JSON.stringify({ error: "Requisição inválida." }), { status: 400, headers }); }

  const suppliedUsername = (body.username || "").trim().toLowerCase();
  const expectedUsername = ownerUsername.trim().toLowerCase();
  const usernameValid = safeEqual(suppliedUsername, expectedUsername);
  const passwordValid = safeEqual(body.password || "", password);
  if (!usernameValid || !passwordValid) {
    return new Response(JSON.stringify({ error: "Usuário ou senha incorretos." }), { status: 401, headers });
  }

  const expires = String(Date.now() + 1000 * 60 * 60 * 24 * 7);
  const userToken = toBase64Url(encoder.encode(ownerUsername));
  const signed = await signature(`${expires}.${userToken}`, secret);
  return new Response(JSON.stringify({ ok: true, username: ownerUsername, role: "owner" }), {
    status: 200,
    headers: {
      ...headers,
      "Set-Cookie": `candlex_session=${expires}.${userToken}.${signed}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,
    },
  });
}
