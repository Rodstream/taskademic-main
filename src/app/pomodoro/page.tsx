'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import styles from './Pomodoro.module.css';

type Mode = 'pomodoro' | 'shortBreak' | 'longBreak';

const DURATIONS: Record<Mode, number> = {
  pomodoro: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

export default function PomodoroPage() {
  const [mode, setMode] = useState<Mode>('pomodoro');
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(DURATIONS.pomodoro);
  const [cycles, setCycles] = useState(0); // pomodoros seguidos
  const [history, setHistory] = useState<string[]>([]);
  const endAtRef = useRef<number | null>(null); // timestamp (ms) cuando termina el bloque

  // Cargar estado guardado
  useEffect(() => {
    const raw = localStorage.getItem('pomodoroState');
    if (!raw) return;
    try {
      const s = JSON.parse(raw) as {
        mode: Mode; running: boolean; remaining: number; endAt: number | null; cycles: number; history: string[];
      };
      setMode(s.mode ?? 'pomodoro');
      setRunning(Boolean(s.running));
      setCycles(s.cycles ?? 0);
      setHistory(s.history ?? []);
      if (s.endAt && s.running) {
        const secs = Math.max(0, Math.round((s.endAt - Date.now()) / 1000));
        setRemaining(secs);
        endAtRef.current = s.endAt;
        if (secs <= 0) setRunning(false);
      } else {
        setRemaining(s.remaining ?? DURATIONS.pomodoro);
        endAtRef.current = null;
      }
    } catch { /* ignore */ }
  }, []);

  // Guardar estado
  useEffect(() => {
    localStorage.setItem(
      'pomodoroState',
      JSON.stringify({ mode, running, remaining, endAt: endAtRef.current, cycles, history }),
    );
  }, [mode, running, remaining, cycles, history]);

  // Título con el tiempo
  useEffect(() => {
    const prev = document.title;
    document.title = `${formatTime(remaining)} • ${labelForMode(mode)}`;
    return () => { document.title = prev; };
  }, [remaining, mode]);

  // Tick sin deriva
  useEffect(() => {
    if (!running) return;
    if (!endAtRef.current) endAtRef.current = Date.now() + remaining * 1000;

    const id = setInterval(() => {
      if (!endAtRef.current) return;
      const secs = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setRemaining(secs);
      if (secs <= 0) {
        clearInterval(id);
        endAtRef.current = null;
        handleFinished();
      }
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  // Al cambiar de modo, reinicia
  useEffect(() => {
    setRemaining(DURATIONS[mode]);
    endAtRef.current = null;
    setRunning(false);
  }, [mode]);

  // Ajuste al volver de otra pestaña
  useEffect(() => {
    const onVis = () => {
      if (running && endAtRef.current) {
        setRemaining(Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000)));
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [running]);

  // Permiso de notificaciones (suave)
  useEffect(() => {
    if (!running && 'Notification' in window && Notification.permission === 'default') {
      const t = setTimeout(() => Notification.requestPermission().catch(() => {}), 5000);
      return () => clearTimeout(t);
    }
  }, [running]);

  const circumference = useMemo(() => 2 * Math.PI * 45, []);
  const dashoffset = useMemo(() => {
    const progress = 1 - remaining / DURATIONS[mode];
    return circumference - progress * circumference;
  }, [remaining, mode, circumference]);

  function formatTime(s: number) {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  }
  function labelForMode(m: Mode) {
    if (m === 'pomodoro') return 'Pomodoro';
    if (m === 'shortBreak') return 'Descanso corto';
    return 'Descanso largo';
  }
  function log(action: string) {
    const at = new Date().toLocaleTimeString();
    setHistory((h) => [...h, `${action} • ${at}`]);
  }

  function start() {
    if (running) return;
    endAtRef.current = Date.now() + remaining * 1000;
    setRunning(true);
    log('▶ Iniciar');
  }
  function pause() {
    if (!running) return;
    setRunning(false);
    endAtRef.current = null;
    log('⏸ Pausa');
  }
  function reset() {
    setRunning(false);
    endAtRef.current = null;
    setRemaining(DURATIONS[mode]);
    log('⟲ Reinicio');
  }
  function changeMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    log(`⇄ Modo: ${labelForMode(next)}`);
  }

  function handleFinished() {
    setRunning(false);
    log('⏰ Finalizado');
    if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Pomodoro', { body: `${labelForMode(mode)} finalizado` });
    }
    if (mode === 'pomodoro') {
      const nextCycles = cycles + 1;
      setCycles(nextCycles);
      const to: Mode = nextCycles % 4 === 0 ? 'longBreak' : 'shortBreak';
      setMode(to);
      setRemaining(DURATIONS[to]);
    } else {
      setMode('pomodoro');
      setRemaining(DURATIONS.pomodoro);
    }
  }

  return (
    <section className={styles.container}>
      <div className={`${styles.card} ${styles[mode]}`}>
        <h2 className={styles.title}>🧠 Modo de Estudio</h2>

        {/* Botones de modo */}
        <div className={styles.modes}>
          <ModeButton active={mode === 'pomodoro'} onClick={() => changeMode('pomodoro')}>
            Pomodoro
          </ModeButton>
          <ModeButton active={mode === 'shortBreak'} onClick={() => changeMode('shortBreak')}>
            Descanso Corto
          </ModeButton>
          <ModeButton active={mode === 'longBreak'} onClick={() => changeMode('longBreak')}>
            Descanso Largo
          </ModeButton>
        </div>

        {/* Anillo de progreso */}
        <svg className={styles.ring} viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="45" className={styles.ringBg} />
          <circle
            cx="50" cy="50" r="45"
            className={styles.ringFg}
            strokeDasharray={circumference}
            strokeDashoffset={dashoffset}
          />
        </svg>

        <p className={styles.time} aria-live="polite" aria-atomic="true">
          {formatTime(remaining)}
        </p>

        {/* Controles */}
        <div className={styles.controls}>
          {!running ? (
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={start}>
              Iniciar
            </button>
          ) : (
            <button className={`${styles.btn} ${styles.btnWarn}`} onClick={pause}>
              Pausar
            </button>
          )}
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={reset}>
            Reiniciar
          </button>
        </div>

        {/* Ciclos */}
        <p className={styles.cycles}>
          Ciclos completados: <strong>{cycles}</strong>
        </p>

        {/* Historial */}
        {history.length > 0 && (
          <div className={styles.history}>
            <h4>📜 Historial</h4>
            <ul>
              {history.slice().reverse().map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className={`${styles.modeButton} ${active ? styles.modeButtonActive : ''}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
