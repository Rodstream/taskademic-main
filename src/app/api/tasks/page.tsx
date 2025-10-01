// src/app/tasks/[id]/page.tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type Task = {
  id: number;
  title: string;
  description: string | null;
  dueDate: string | null; // ISO
  completed: boolean;
};

function colorPorFecha(iso?: string | null): string {
  if (!iso) return '#4CAF50';
  const hoy = new Date();
  const limite = new Date(iso);
  const diff = (limite.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24);
  if (diff <= 1) return '#f44336'; // rojo
  if (diff <= 3) return '#ff9800'; // naranja
  if (diff <= 7) return '#ffc107'; // amarillo
  return '#4CAF50'; // verde
}

export default function TaskDetailPage({ params }: { params: { id: string } }) {
  const taskId = Number(params.id);

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // edición
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const flash = (msg: string) => {
    setBanner(msg);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setBanner(''), 2500);
  };

  // cargar una sola tarea
  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();

    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/tasks`, {
          credentials: 'include',
          cache: 'no-store',
          signal: ctrl.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No autorizado');

        const found: Task | undefined = (data.tasks as Task[]).find(t => t.id === taskId);
        if (!found) {
          setError('No se encontró la tarea.');
          setTask(null);
        } else {
          setTask(found);
          // precargar edición
          setEditTitle(found.title);
          setEditDescription(found.description || '');
          setEditDueDate(found.dueDate ? new Date(found.dueDate).toISOString().slice(0, 10) : '');
        }
      } catch (e: any) {
        if (alive) setError(e?.message || 'Error al cargar tarea');
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [taskId]);

  const progreso = useMemo(() => (task ? (task.completed ? 100 : 0) : 0), [task]);

  async function toggleCompletada() {
    if (!task) return;
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ completed: !task.completed }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'Error al actualizar');
    setTask(data.task);
    flash(!task.completed ? 'Tarea completada.' : 'Tarea marcada como pendiente.');
  }

  async function guardarCambios() {
    if (!task) return;
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        title: editTitle.trim() || undefined,
        description: editDescription.trim() || undefined,
        dueDate: editDueDate ? new Date(editDueDate).toISOString() : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'Error al editar');
    setTask(data.task);
    flash('Tarea actualizada.');
  }

  async function eliminarTarea() {
    if (!task) return;
    if (!confirm('¿Eliminar esta tarea?')) return;
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'Error al eliminar');
    flash('Tarea eliminada.');
    // redirigí manual (simple) al listado:
    window.location.href = '/tasks';
  }

  return (
    <section style={{ padding: '2rem' }}>
      <div style={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h1 style={styles.title}>Detalle de tarea</h1>
          <Link href="/tasks" style={styles.linkVolver}>← Volver</Link>
        </div>

        {banner && <div style={styles.banner}>{banner}</div>}
        {error && <div style={styles.error}>{error}</div>}

        {loading ? (
          <p style={{ textAlign: 'center', color: '#666' }}>Cargando…</p>
        ) : !task ? (
          <p style={{ textAlign: 'center', color: '#666' }}>No se encontró la tarea.</p>
        ) : (
          <>
            <div style={{ height: 10, background: '#ddd', borderRadius: 5, overflow: 'hidden', marginBottom: 16 }}>
              <div style={{ height: '100%', background: '#57b87b', width: `${progreso}%`, transition: 'width .3s' }} />
            </div>

            <div style={styles.row}>
              <label style={styles.label}>Título</label>
              <input
                value={editTitle}
                onChange={e => setEditTitle(e.target.value)}
                placeholder="Título"
                style={styles.input}
              />
            </div>

            <div style={styles.row}>
              <label style={styles.label}>Descripción</label>
              <textarea
                value={editDescription}
                onChange={e => setEditDescription(e.target.value)}
                placeholder="Descripción"
                style={{ ...styles.input, minHeight: 90 }}
              />
            </div>

            <div style={styles.row}>
              <label style={styles.label}>Fecha límite</label>
              <input
                type="date"
                value={editDueDate}
                onChange={e => setEditDueDate(e.target.value)}
                style={styles.input}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button onClick={guardarCambios} style={{ ...styles.btn, background: '#57b87b', color: '#fff' }}>
                Guardar cambios
              </button>
              <button onClick={toggleCompletada} style={{ ...styles.btn, background: task.completed ? '#ff9800' : '#4CAF50', color: task.completed ? '#000' : '#fff' }}>
                {task.completed ? 'Marcar pendiente' : 'Marcar completada'}
              </button>
              <button onClick={eliminarTarea} style={{ ...styles.btn, background: '#d9534f', color: '#fff' }}>
                Eliminar
              </button>
            </div>

            <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              {task.dueDate && (
                <>
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: colorPorFecha(task.dueDate) }} />
                  <span style={styles.badge(task)}>
                    {task.completed ? 'Completada' : `Vence ${new Date(task.dueDate).toLocaleDateString()}`}
                  </span>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

const styles: Record<string, any> = {
  card: { maxWidth: 800, margin: '0 auto', padding: '1.25rem', borderRadius: 16, background: '#f9fdfb', boxShadow: '0 20px 60px rgba(0,0,0,.12)' },
  title: { fontSize: '1.8rem', color: '#210440', margin: 0 },
  linkVolver: { textDecoration: 'none', color: '#0d6efd', fontWeight: 600 },
  banner: { background: '#d1ecf1', color: '#0c5460', padding: '0.75rem 1rem', borderRadius: 8, border: '1px solid #bee5eb', marginTop: 12 },
  error: { background: '#fdecea', color: '#b71c1c', padding: '0.75rem 1rem', borderRadius: 8, border: '1px solid #f5c5c3', marginTop: 12 },
  row: { display: 'grid', gridTemplateColumns: '140px 1fr', gap: 12, alignItems: 'center', marginTop: 12 },
  label: { fontWeight: 700, color: '#2a2a2a' },
  input: { padding: '0.8rem 0.95rem', borderRadius: 10, border: '1px solid #dfe5e2', outline: 'none', background: '#fff' },
  btn: { padding: '0.6rem 0.95rem', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 700 },
  badge: (t: Task) => ({ fontSize: 12, padding: '0.3rem 0.55rem', borderRadius: 999, background: t.completed ? '#e6f5ec' : '#eef4ff', color: t.completed ? '#2e7d32' : '#2a4a8a', border: `1px solid ${t.completed ? '#cce9d7' : '#d6def8'}` }),
};
