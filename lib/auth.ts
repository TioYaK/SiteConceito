import crypto from 'crypto';
import { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'studio_admin_session';

export interface SessionUser {
  nome: string;
  email: string;
  cargo: string;
}

function getAuthSecret(): string {
  return (
    process.env.STUDIO_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-local-studio-secret'
  );
}

function signValue(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(payloadB64)
    .digest('base64url');
}

export function computeWorkerToken(): string {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update('studio-whatsapp-worker-v1')
    .digest('hex');
}

export function verifyCredentials(email: string, password: string): SessionUser | null {
  const expectedEmail = (process.env.STUDIO_ADMIN_EMAIL || 'buia.buia@hotmail.com').trim().toLowerCase();
  const expectedPassword = process.env.STUDIO_ADMIN_PASSWORD || 'bruna2026';

  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = (password || '').trim();

  if (cleanEmail !== expectedEmail || cleanPass !== expectedPassword) {
    return null;
  }

  return {
    nome: 'Bruna Meireles',
    email: expectedEmail,
    cargo: 'Proprietária & Master Lash'
  };
}

export function createSessionToken(user: SessionUser, ttlMs = 1000 * 60 * 60 * 24 * 30): string {
  const payload = {
    ...user,
    exp: Date.now() + ttlMs
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signValue(payloadB64);
  return `${payloadB64}.${sig}`;
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const k = part.slice(0, eq).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}

export function verifySessionToken(token: string | null): SessionUser | null {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) return null;

  const expectedSig = signValue(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed?.email || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return {
      nome: parsed.nome || 'Bruna Meireles',
      email: parsed.email,
      cargo: parsed.cargo || 'Proprietária & Master Lash'
    };
  } catch {
    return null;
  }
}

export function isValidWorkerRequest(request: Request): boolean {
  const headerToken = (request.headers.get('x-studio-worker-token') || '').trim();
  if (!headerToken) return false;
  const expected = computeWorkerToken();
  const a = Buffer.from(headerToken);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function getSessionFromRequest(request: Request): SessionUser | null {
  const cookieHeader = request.headers.get('cookie');
  const token = parseCookieHeader(cookieHeader, SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

export type AuthCheckResult =
  | { ok: true; user: SessionUser | null; isWorker: boolean; response?: NextResponse }
  | { ok: false; user?: null; isWorker?: false; response: NextResponse };

export function requireAdmin(
  request: Request,
  options: { allowWorker?: boolean } = {}
): AuthCheckResult {
  const sessionUser = getSessionFromRequest(request);
  if (sessionUser) {
    return { ok: true, user: sessionUser, isWorker: false };
  }
  if (options.allowWorker && isValidWorkerRequest(request)) {
    return { ok: true, user: null, isWorker: true };
  }
  return {
    ok: false,
    response: NextResponse.json(
      { error: 'Sessão expirada ou não autorizada. Faça login novamente.' },
      { status: 401 }
    )
  };
}
