import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionFromRequest,
  verifyCredentials
} from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const user = getSessionFromRequest(request);
  return NextResponse.json(
    {
      authenticated: Boolean(user),
      usuario: user
    },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));

    if (body?.action === 'logout') {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 0
      });
      return res;
    }

    const email = String(body?.email || '');
    const senha = String(body?.senha || '');
    if (!email.trim() || !senha.trim()) {
      return NextResponse.json({ error: 'Preencha seu e-mail e senha.' }, { status: 400 });
    }

    const user = verifyCredentials(email, senha);
    if (!user) {
      return NextResponse.json({ error: 'E-mail ou senha incorretos.' }, { status: 401 });
    }

    const token = createSessionToken(user);
    const res = NextResponse.json({ ok: true, usuario: user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Erro ao processar autenticação.' }, { status: 500 });
  }
}
