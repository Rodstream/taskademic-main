import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';

export const runtime = 'nodejs';

function getUserIdFromCookie(req: NextRequest): number | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  const token = req.cookies.get('session_token')?.value;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret) as { sub?: number | string };
    const raw = payload?.sub;
    const id = typeof raw === 'string' ? parseInt(raw, 10) : raw;
    return Number.isFinite(id as number) ? (id as number) : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromCookie(req);
  if (!userId) return NextResponse.json({ user: null }, { status: 200 });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, description: true, createdAt: true, updatedAt: true },
  });

  return NextResponse.json({ user: user ?? null }, { status: 200 });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { status: 200 });
  res.cookies.set('session_token', '', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 0 });
  return res;
}
