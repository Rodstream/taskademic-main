import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';

export const runtime = 'nodejs';

function getUserIdFromReq(req: NextRequest): number | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  const cookie = req.cookies.get('session_token')?.value;
  const auth = req.headers.get('authorization');
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
  const token = cookie || bearer;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret) as { sub?: number | string };
    const sub = payload?.sub;
    const id = typeof sub === 'string' ? parseInt(sub, 10) : sub;
    return Number.isFinite(id as number) ? (id as number) : null;
  } catch { return null; }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = getUserIdFromReq(req);
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const body = await req.json();
  const data: any = {};
  if (typeof body.title === 'string' && body.title.trim()) data.title = body.title.trim();
  if (typeof body.description === 'string') data.description = body.description.trim() || null;
  if (typeof body.completed === 'boolean') data.completed = body.completed;
  if (typeof body.dueDate === 'string') {
    data.dueDate = body.dueDate ? new Date(body.dueDate) : null;
    if (data.dueDate && isNaN(data.dueDate.getTime())) {
      return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 });
    }
  }

  // asegura ownership
  const owner = await prisma.task.findFirst({ where: { id, userId } });
  if (!owner) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  const task = await prisma.task.update({ where: { id }, data });
  return NextResponse.json({ task }, { status: 200 });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = getUserIdFromReq(req);
  if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const owner = await prisma.task.findFirst({ where: { id, userId } });
  if (!owner) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  await prisma.task.delete({ where: { id } });
  return NextResponse.json({ ok: true }, { status: 200 });
}
