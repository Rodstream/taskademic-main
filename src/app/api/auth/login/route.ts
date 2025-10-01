import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { email: rawEmail, password } = await req.json();
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

    if (!email || typeof password !== 'string') {
      return NextResponse.json({ error: 'Email y contraseña son obligatorios' }, { status: 400 });
    }

    const userDb = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, description: true, passwordHash: true, createdAt: true, updatedAt: true },
    });
    if (!userDb || !userDb.passwordHash) {
      return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 });
    }

    const ok = await bcrypt.compare(password, userDb.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 });
    }

    const { passwordHash, ...user } = userDb;

    const secret = process.env.AUTH_SECRET;
    if (!secret) return NextResponse.json({ error: 'Falta AUTH_SECRET en .env' }, { status: 500 });

    const token = jwt.sign({ sub: user.id, email: user.email }, secret, { expiresIn: '7d' });

    const res = NextResponse.json({ user }, { status: 200 });
    res.cookies.set('session_token', token, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
      path: '/', maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Error inesperado' }, { status: 500 });
  }
}
