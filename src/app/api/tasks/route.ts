import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';

export const runtime = 'nodejs';

function getUserIdFromReq(req: NextRequest): number | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;

  // 1) Cookie httpOnly
  const fromCookie = req.cookies.get('session_token')?.value;

  // 2) Bearer (opcional, por compatibilidad)
  const auth = req.headers.get('authorization');
  const fromHeader = auth?.startsWith('Bearer ') ? auth.slice(7) : null;

  const token = fromCookie || fromHeader;
  if (!token) return null;

  try {
    const payload = jwt.verify(token, secret) as { sub?: number | string };
    const sub = payload?.sub;
    const id = typeof sub === 'string' ? parseInt(sub, 10) : sub;
    return Number.isFinite(id as number) ? (id as number) : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const userId = getUserIdFromReq(req);
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const tasks = await prisma.task.findMany({
    where: { userId },
    orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }],
  });
  return NextResponse.json({ tasks }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromReq(req);
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const body = await req.json();
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : undefined;
  const dueDate = body.dueDate ? new Date(body.dueDate) : null;

  if (!title || !dueDate || isNaN(dueDate!.getTime())) {
    return NextResponse.json({ error: 'Título y fecha son obligatorios' }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: { userId, title, description, dueDate, completed: false },
  });
  return NextResponse.json({ task }, { status: 201 });
}
