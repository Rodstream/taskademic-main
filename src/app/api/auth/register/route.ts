// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const name =
      typeof body.name === 'string' ? body.name.trim() : undefined;
    const description =
      typeof body.description === 'string' ? body.description.trim() : undefined;
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password =
      typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email y contraseña son obligatorios' },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    // Evita explotar por unique
    const exists = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json(
        { error: 'El email ya está registrado' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: { email, name, description, passwordHash },
      select: {
        id: true,
        email: true,
        name: true,
        description: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Firma de JWT (usa AUTH_SECRET en .env)
    const secret = process.env.AUTH_SECRET;
    if (!secret) {
      // Si falta la secret, al menos devuelve el user para diagnosticar
      return NextResponse.json(
        { error: 'Falta AUTH_SECRET en el entorno' },
        { status: 500 }
      );
    }

    const token = jwt.sign(
      { sub: user.id, email: user.email },
      secret,
      { expiresIn: '7d' }
    );

    // Setea cookie httpOnly + devuelve token para el AuthContext
    const res = NextResponse.json({ user, token }, { status: 201 });
    res.cookies.set('session_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 días
    });

    return res;
  } catch (err: any) {
    if (err?.code === 'P2002') {
      // carrera contra unique
      return NextResponse.json(
        { error: 'El email ya está registrado' },
        { status: 409 }
      );
    }
    console.error('Register error:', err);
    return NextResponse.json(
      { error: 'Error inesperado' },
      { status: 500 }
    );
  }
}
