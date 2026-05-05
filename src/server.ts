import crypto from "node:crypto";
import { config as loadEnv } from "dotenv";
import express from "express";

loadEnv();

const app = express();

const CLIENT_PORT = process.env.CLIENT_PORT ?? "3000";
const CLIENT_BASE_URL = process.env.CLIENT_BASE_URL ?? `http://localhost:${CLIENT_PORT}`;
const AUTH_SERVER_BASE_URL = process.env.AUTH_SERVER_BASE_URL ?? "http://localhost:8000";
const CLIENT_ID = process.env.OIDC_CLIENT_ID ?? "";
const CLIENT_REDIRECT_URI = process.env.OIDC_REDIRECT_URI ?? `${CLIENT_BASE_URL}/callback`;
const CLIENT_SCOPE = process.env.OIDC_SCOPE ?? "openid profile email";
const COOKIE_SECRET = process.env.CLIENT_COOKIE_SECRET ?? "dev-client-cookie-secret";
const COOKIE_SECURE = process.env.COOKIE_SECURE === "true";

type CookieOptions = {
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  sameSite?: "Lax" | "Strict" | "None";
  secure?: boolean;
};

function renderPage(title: string, body: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      --bg: #ffffff;
      --bg-secondary: #f5f5f5;
      --bg-card: #ffffff;
      --fg: #000000;
      --fg-secondary: #666666;
      --border: #e0e0e0;
      --accent: #000000;
      --accent-hover: #333333;
      --shadow: rgba(0, 0, 0, 0.08);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: var(--fg);
      background: var(--bg);
      line-height: 1.6;
      min-height: 100vh;
    }
    .shell {
      max-width: 960px;
      margin: 0 auto;
      padding: 40px 24px;
      display: grid;
      gap: 24px;
    }
    .hero {
      padding: 60px 0 40px;
    }
    .hero h1 {
      font-size: clamp(2.5rem, 6vw, 4rem);
      font-weight: 700;
      line-height: 1.1;
      letter-spacing: -0.02em;
      margin-bottom: 16px;
      max-width: 12ch;
    }
    .hero p {
      font-size: 1.125rem;
      color: var(--fg-secondary);
      margin-bottom: 8px;
    }
    .panel {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 32px;
      box-shadow: 0 1px 3px var(--shadow);
    }
    .panel h2 {
      font-size: 1.5rem;
      font-weight: 600;
      margin-bottom: 12px;
    }
    .panel p {
      color: var(--fg-secondary);
      margin-bottom: 16px;
    }
    .cta {
      display: inline-block;
      padding: 14px 28px;
      border-radius: 8px;
      text-decoration: none;
      color: #ffffff;
      background: var(--accent);
      font-weight: 500;
      transition: background 0.2s ease;
    }
    .cta:hover {
      background: var(--accent-hover);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      align-items: center;
      margin-top: 16px;
    }
    .link {
      color: var(--fg);
      text-decoration: none;
      font-weight: 500;
      padding: 8px 16px;
      border: 1px solid var(--border);
      border-radius: 8px;
      transition: all 0.2s ease;
    }
    .link:hover {
      background: var(--bg-secondary);
      border-color: var(--fg);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 16px;
      margin-top: 20px;
    }
    .claim {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 16px;
      background: var(--bg-secondary);
    }
    .claim strong {
      display: block;
      margin-bottom: 8px;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--fg-secondary);
    }
    .claim pre {
      font-size: 0.95rem;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: "SF Mono", Monaco, "Cascadia Mono", monospace;
    }
    .counter {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 12px 20px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--bg-secondary);
      margin-top: 20px;
    }
    .counter button {
      border: none;
      border-radius: 6px;
      background: var(--accent);
      color: #ffffff;
      padding: 8px 16px;
      cursor: pointer;
      font-weight: 500;
      transition: background 0.2s ease;
    }
    .counter button:hover {
      background: var(--accent-hover);
    }
    .counter strong {
      font-size: 1.25rem;
      font-weight: 600;
      min-width: 2ch;
      text-align: center;
    }
    pre {
      white-space: pre-wrap;
      word-break: break-word;
      font-family: "SF Mono", Monaco, "Cascadia Mono", monospace;
      font-size: 0.9rem;
      color: var(--fg-secondary);
    }
    code {
      font-family: "SF Mono", Monaco, "Cascadia Mono", monospace;
      font-size: 0.9em;
      background: var(--bg-secondary);
      padding: 2px 6px;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <main class="shell">${body}</main>
  <script>
    const countKey = "sample-client-counter";
    const countNode = document.querySelector("[data-counter-value]");
    const button = document.querySelector("[data-counter-button]");
    if (countNode && button) {
      let count = Number(window.localStorage.getItem(countKey) || "0");
      countNode.textContent = String(count);
      button.addEventListener("click", () => {
        count += 1;
        window.localStorage.setItem(countKey, String(count));
        countNode.textContent = String(count);
      });
    }
  </script>
</body>
</html>`;
}

function parseCookies(cookieHeader?: string) {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) {
    return cookies;
  }

  cookieHeader.split(";").forEach((part) => {
    const [name, ...rest] = part.trim().split("=");
    cookies[name] = decodeURIComponent(rest.join("="));
  });

  return cookies;
}

function signValue(value: string) {
  return crypto.createHmac("sha256", COOKIE_SECRET).update(value).digest("base64url");
}

function encodeSignedJson(payload: Record<string, string>) {
  const value = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${value}.${signValue(value)}`;
}

function decodeSignedJson(value?: string | null) {
  if (!value) {
    return null;
  }

  const [encoded, signature] = value.split(".");
  if (!encoded || !signature || signValue(encoded) !== signature) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function serializeCookie(name: string, value: string, options: CookieOptions = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];

  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${options.maxAge}`);
  }

  parts.push(`Path=${options.path ?? "/"}`);
  parts.push(`SameSite=${options.sameSite ?? "Lax"}`);

  if (options.httpOnly) {
    parts.push("HttpOnly");
  }

  if (options.secure) {
    parts.push("Secure");
  }

  return parts.join("; ");
}

function appendCookies(res: express.Response, cookies: string[]) {
  res.setHeader("Set-Cookie", cookies);
}

function clearCookie(name: string) {
  return serializeCookie(name, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "Lax",
    secure: COOKIE_SECURE,
  });
}

function decodeJwtPayload(idToken: string): Record<string, unknown> | null {
  try {
    const parts = idToken.split(".");
    if (parts.length !== 3) return null;
    const payload = parts[1];
    const decoded = Buffer.from(payload, "base64url").toString("utf8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function createPkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

async function exchangeAuthorizationCode(code: string, codeVerifier: string) {
  const response = await fetch(`${AUTH_SERVER_BASE_URL}/o/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: CLIENT_ID,
      code,
      code_verifier: codeVerifier,
      redirect_uri: CLIENT_REDIRECT_URI,
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error_description ?? "Token exchange failed");
  }

  return payload;
}

async function refreshTokens(refreshToken: string) {
  const response = await fetch(`${AUTH_SERVER_BASE_URL}/o/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "refresh_token",
      client_id: CLIENT_ID,
      refresh_token: refreshToken,
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error_description ?? "Refresh failed");
  }

  return payload;
}

async function fetchUserInfo(accessToken: string) {
  const response = await fetch(`${AUTH_SERVER_BASE_URL}/o/userinfo`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error_description ?? "userinfo failed");
  }

  return payload;
}

function tokenCookies(tokens: Record<string, string | number>) {
  const accessTokenLifetime = Number(tokens.expires_in ?? 300);
  const refreshTokenLifetime = 60 * 60 * 24 * 30;

  return [
    serializeCookie("oidc_access_token", String(tokens.access_token), {
      httpOnly: true,
      maxAge: accessTokenLifetime,
      path: "/",
      sameSite: "Lax",
      secure: COOKIE_SECURE,
    }),
    serializeCookie("oidc_refresh_token", String(tokens.refresh_token), {
      httpOnly: true,
      maxAge: refreshTokenLifetime,
      path: "/",
      sameSite: "Lax",
      secure: COOKIE_SECURE,
    }),
  ];
}

async function resolveUserSession(req: express.Request, res: express.Response) {
  const cookies = parseCookies(req.headers.cookie);
  let accessToken = cookies.oidc_access_token;
  const refreshToken = cookies.oidc_refresh_token;

  if (!accessToken && !refreshToken) {
    return null;
  }

  try {
    if (!accessToken && refreshToken) {
      const refreshed = await refreshTokens(refreshToken);
      appendCookies(res, tokenCookies(refreshed));
      accessToken = String(refreshed.access_token);
    }

    return await fetchUserInfo(String(accessToken));
  } catch {
    if (!refreshToken) {
      return null;
    }

    try {
      const refreshed = await refreshTokens(refreshToken);
      appendCookies(res, tokenCookies(refreshed));
      return await fetchUserInfo(String(refreshed.access_token));
    } catch {
      appendCookies(res, [
        clearCookie("oidc_access_token"),
        clearCookie("oidc_refresh_token"),
        clearCookie("oidc_tx"),
      ]);
      return null;
    }
  }
}

app.get("/", async (req, res) => {
  const claims = await resolveUserSession(req, res);
  const authSection = claims
    ? `<div class="row"><a class="cta" href="/profile">View profile</a><a class="link" href="/logout">Logout</a></div>`
    : `<a class="cta" href="/login">Login with OIDC</a>`;

  res.send(
    renderPage(
      "Sample OIDC Client",
      `<section class="hero">
        <h1>OIDC<br/>Authentication</h1>
        <p>Plain HTML. Tiny BFF. Secure cookies.</p>
        <p>The sample keeps the UI simple and moves code exchange, refresh, and cookie management onto a small local server.</p>
        ${authSection}
        <div class="counter">
          <span>Counter</span>
          <strong data-counter-value>0</strong>
          <button type="button" data-counter-button>Increment</button>
        </div>
      </section>
      <section class="panel">
        <h2>Session Status</h2>
        <p>${claims ? "You have an active authenticated session." : "No active session. Login to continue."}</p>
      </section>`,
    ),
  );
});

app.get("/login", (_req, res) => {
  if (!CLIENT_ID) {
    res.status(500).send(renderPage("Configuration Error", `<section class="panel"><h2>Missing Client ID</h2><p>Set <code>OIDC_CLIENT_ID</code> in <code>.env</code> after registering the sample callback URI.</p><a class="link" href="/">Back to Home</a></section>`));
    return;
  }

  const { codeVerifier, codeChallenge } = createPkcePair();
  const state = crypto.randomBytes(24).toString("base64url");
  const nonce = crypto.randomBytes(24).toString("base64url");
  const txCookie = encodeSignedJson({ state, codeVerifier, nonce });

  appendCookies(res, [
    serializeCookie("oidc_tx", txCookie, {
      httpOnly: true,
      maxAge: 600,
      path: "/",
      sameSite: "Lax",
      secure: COOKIE_SECURE,
    }),
  ]);

  const authorizeUrl = new URL(`${AUTH_SERVER_BASE_URL}/o/authorize`);
  authorizeUrl.searchParams.set("client_id", CLIENT_ID);
  authorizeUrl.searchParams.set("redirect_uri", CLIENT_REDIRECT_URI);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", CLIENT_SCOPE);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("nonce", nonce);
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  res.redirect(authorizeUrl.toString());
});

app.get("/callback", async (req, res) => {
  const tx = decodeSignedJson(parseCookies(req.headers.cookie).oidc_tx);
  const code = typeof req.query.code === "string" ? req.query.code : null;
  const state = typeof req.query.state === "string" ? req.query.state : null;

  if (!tx || !code || !state || tx.state !== state) {
    res.status(400).send(renderPage("State Validation Failed", `<section class="panel"><h2>Callback Validation Failed</h2><p>The state value did not match the saved login transaction. This could indicate a CSRF attack attempt.</p><a class="link" href="/login">Try Login Again</a></section>`));
    return;
  }

  try {
    const tokens = await exchangeAuthorizationCode(code, tx.codeVerifier);

    // Verify nonce if id_token is present
    if (tokens.id_token && tx.nonce) {
      const payload = decodeJwtPayload(tokens.id_token);
      if (!payload || typeof payload.nonce !== 'string' || payload.nonce !== tx.nonce) {
        // Nonce mismatch or missing
        appendCookies(res, [clearCookie("oidc_tx")]);
        res.status(400).send(renderPage("Nonce Verification Failed", `<section class="panel"><h2>Nonce Mismatch</h2><p>The ID token nonce does not match the expected value. This could indicate a replay attack.</p><a class="link" href="/login">Try Login Again</a></section>`));
        return;
      }
    }

    appendCookies(res, [
      ...tokenCookies(tokens),
      clearCookie("oidc_tx"),
    ]);
    res.redirect("/profile");
  } catch (error) {
    res.status(400).send(renderPage("Token Exchange Failed", `<section class="panel"><h2>Token Exchange Failed</h2><p>${String((error as Error).message)}</p><a class="link" href="/login">Try Login Again</a></section>`));
  }
});

app.get("/profile", async (req, res) => {
  const claims = await resolveUserSession(req, res);
  if (!claims) {
    res.redirect("/");
    return;
  }

  const claimEntries = Object.entries(claims)
    .map(
      ([key, value]) => `<div class="claim"><strong>${key}</strong><pre>${String(value)}</pre></div>`,
    )
    .join("");

  res.send(
    renderPage(
      "Profile",
      `<section class="panel">
        <div class="row">
          <h2 style="margin:0;flex:1">Authenticated Profile</h2>
          <a class="link" href="/">Home</a>
          <a class="link" href="/logout">Logout</a>
        </div>
        <p>The BFF loaded these claims from <code>/o/userinfo</code> using the access token from an <code>HttpOnly</code> cookie.</p>
        <div class="grid">${claimEntries}</div>
        <div class="counter">
          <span>Counter</span>
          <strong data-counter-value>0</strong>
          <button type="button" data-counter-button>Increment</button>
        </div>
      </section>`,
    ),
  );
});

app.get("/logout", async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const refreshToken = cookies.oidc_refresh_token;

  if (refreshToken) {
    try {
      await fetch(`${AUTH_SERVER_BASE_URL}/o/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: CLIENT_ID,
          refresh_token: refreshToken,
        }),
      });
    } catch {
      // Best effort logout. Local cookies are still cleared below.
    }
  }

  appendCookies(res, [
    clearCookie("oidc_access_token"),
    clearCookie("oidc_refresh_token"),
    clearCookie("oidc_tx"),
  ]);
  res.redirect("/");
});

app.listen(Number(CLIENT_PORT), () => {
  console.log(`Sample client running on ${CLIENT_BASE_URL}`);
});
