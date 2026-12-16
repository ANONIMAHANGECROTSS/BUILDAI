"use client";

// Provider training VoidAlpha v2 — training ASLI berjalan di server Supabase.
// Browser hanya polling status + log dari database tiap 3 detik dan
// mengirim perintah toggle/reset. Tutup web / pindah device: training lanjut.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  trainStatus,
  trainLogs,
  trainToggle,
  trainReset,
  engineKick,
  SupabaseNotReadyError,
  type TrainStatus,
  type TrainLogEntry,
} from "@/lib/supabase";

export type { TrainStatus, TrainLogEntry };

export interface LogLine {
  id: number;
  at: number; // ms aktif server
  text: string;
}

interface TrainingCtxValue {
  stats: TrainStatus | null;
  logs: LogLine[];
  running: boolean;
  ready: boolean; // engine server terpasang (SQL sudah dijalankan)
  lossHistory: number[];
  pause: () => void;
  resume: () => void;
  reset: () => void;
}

const TrainingCtx = createContext<TrainingCtxValue | null>(null);

export function useTraining(): TrainingCtxValue {
  const c = useContext(TrainingCtx);
  if (!c) throw new Error("useTraining harus dipakai di dalam TrainingProvider");
  return c;
}

const MAX_LOGS = 400;
const MAX_LOSS_HISTORY = 90;
const POLL_MS = 3000;

export function TrainingProvider({ children }: { children: React.ReactNode }) {
  const [stats, setStats] = useState<TrainStatus | null>(null);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [lossHistory, setLossHistory] = useState<number[]>([]);
  const lastLogId = useRef(0);

  // ---- polling loop: status + log baru dari server ----
  useEffect(() => {
    let alive = true;
    let busy = false;

    const poll = async () => {
      if (!alive || busy) return;
      busy = true;
      try {
        const s = await trainStatus();
        if (!alive) return;
        setStats(s);
        setRunning(s.running);
        setReady(true);
        if (s.loss != null) {
          setLossHistory((h) => {
            const n = [...h, s.loss as number];
            return n.length > MAX_LOSS_HISTORY ? n.slice(-MAX_LOSS_HISTORY) : n;
          });
        }
        const rows = await trainLogs(lastLogId.current);
        if (!alive || !rows || rows.length === 0) return;
        lastLogId.current = rows[rows.length - 1].id;
        setLogs((prev) => {
          const seen = new Set(prev.map((l) => l.id));
          const fresh = rows
            .filter((r) => !seen.has(r.id))
            .map((r) => ({ id: r.id, at: r.at_ms, text: r.text }));
          const n = [...prev, ...fresh];
          return n.length > MAX_LOGS ? n.slice(-MAX_LOGS) : n;
        });
      } catch (e) {
        if (alive && !(e instanceof SupabaseNotReadyError)) {
          // network glitch — biarkan polling lanjut di tick berikutnya
        }
      } finally {
        busy = false;
      }
    };

    void poll();
    const iv = setInterval(poll, POLL_MS);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, []);

  const resume = useCallback(async () => {
    try {
      await trainToggle(true);
      setRunning(true);
      setReady(true);
      // nendang edge function langsung — tick pertama jalan seketika,
      // tanpa nunggu cron 10 dtk (cron tetap lanjut di background server)
      void engineKick();
    } catch {
      /* error ditangani lewat polling berikutnya */
    }
  }, []);

  const pause = useCallback(async () => {
    try {
      await trainToggle(false);
      setRunning(false);
      setReady(true);
    } catch {
      /* error ditangani lewat polling berikutnya */
    }
  }, []);

  const reset = useCallback(async () => {
    try {
      await trainReset();
      setLogs([]);
      setLossHistory([]);
      setStats(null);
      lastLogId.current = 0;
      // kalau running, tick berikutnya inisialisasi ulang bobot seketika
      void engineKick();
    } catch {
      /* error ditangkap lewat polling berikutnya */
    }
  }, []);

  const value = useMemo<TrainingCtxValue>(
    () => ({ stats, logs, running, ready, lossHistory, pause, resume, reset }),
    [stats, logs, running, ready, lossHistory, pause, resume, reset]
  );

  return <TrainingCtx.Provider value={value}>{children}</TrainingCtx.Provider>;
}
