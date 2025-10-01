import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getUserFromRequest } from '@/lib/auth';
import bcrypt from 'bcryptjs';

export const runtime = 'nodejs';

/** 
 * Acepta payloads de auth con `id` o `userId` como PK, en string o number.
 */
function authId(auth: any): number | null {
  if (!auth) return null;

  const raw =
    auth.id ?? auth.userId ?? (auth.user?.id ?? auth.user?.userId);

  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await getUserFromRequest(req);
    const id = authId(auth);
    if (!id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        description: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ user });
  } catch (err) {
    console.error('Profile GET error:', err);
    return NextResponse.json({ error: 'Error inesperado' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getUserFromRequest(req);
    const id = authId(auth);
    if (!id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({} as any));

    const name =
      typeof body.name === 'string' ? body.name.trim() : undefined;
    const description =
      typeof body.description === 'string' ? body.description.trim() : undefined;
    const newPassword =
      typeof body.password === 'string' ? body.password : undefined;

    if (name === undefined && description === undefined && !newPassword) {
      return NextResponse.json(
        { error: 'No se enviaron cambios' },
        { status: 400 }
      );
    }

    const data: Record<string, any> = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;

    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: 'La contraseña debe tener al menos 6 caracteres' },
          { status: 400 }
        );
      }
      data.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        description: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error('Profile PATCH error:', err);
    return NextResponse.json({ error: 'Error inesperado' }, { status: 500 });
  }
}
