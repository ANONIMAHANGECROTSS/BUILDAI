"use client";

// Provider training VoidAlpha — menghubungkan Trainer (worker backprop)
// ke seluruh view: stats, log, status on/off, snapshot untuk save.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Trainer, type TrainStats, type LogLine, type SnapshotResult } from "@/lib/trainer";

interface TrainingCtxValue {
  stats: TrainStats | null;
  logs: LogLine[];
  running: boolean;
  ready: boolean;
  fallbackMode: boolean;
  lossHistory: number[];
  pause: () => void;
  resume: () => void;
  reset: () => void;
  getSnapshot: () => Promise<SnapshotResult | null>;
}

const TrainingCtx = createContext<TrainingCtxValue | null>(null);

export function useTraining(): TrainingCtxValue {
  const c = useContext(TrainingCtx);
  if (!c) throw new Error("useTraining harus dipakai di dalam TrainingProvider");
  return c;
}

const MAX_LOGS = 400;
const MAX_LOSS_HISTORY = 90;

export function TrainingProvider({ children }: { children: React.ReactNode }) {
  const [stats, setStats] = useState<TrainStats | null>(null);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [lossHistory, setLossHistory] = useState<number[]>([]);
  const trainerRef = useRef<Trainer | null>(null);

  useEffect(() => {
    const t = new Trainer();
    trainerRef.current = t;

    t.onStats = (s) => {
      setStats(s);
      setReady(true);
      if (s.loss != null) {
        setLossHistory((h) => {
          const n = [...h, s.loss as number];
          return n.length > MAX_LOSS_HISTORY ? n.slice(-MAX_LOSS_HISTORY) : n;
        });
      }
    };
    t.onLog = (l) => {
      setLogs((prev) => {
        const n = [...prev, l];
        return n.length > MAX_LOGS ? n.slice(-MAX_LOGS) : n;
      });
    };
    t.onState = (r) => setRunning(r);

    const iv = setInterval(() => setFallbackMode(t.isFallback), 1500);
    t.start();

    return () => {
      clearInterval(iv);
      t.dispose();
    };
  }, []);

  const pause = useCallback(() => trainerRef.current?.pause(), []);
  const resume = useCallback(() => trainerRef.current?.resume(), []);

  const reset = useCallback(() => {
    setLogs([]);
    setLossHistory([]);
    setStats(null);
    trainerRef.current?.reset();
  }, []);

  const getSnapshot = useCallback(async () => {
    const t = trainerRef.current;
    if (!t) return null;
    const r = await t.getSnapshot();
    return r ?? null;
  }, []);

  const value = useMemo<TrainingCtxValue>(
    () => ({
      stats,
      logs,
      running,
      ready,
      fallbackMode,
      lossHistory,
      pause,
      resume,
      reset,
      getSnapshot,
    }),
    [stats, logs, running, ready, fallbackMode, lossHistory, pause, resume, reset, getSnapshot]
  );

  return <TrainingCtx.Provider value={value}>{children}</TrainingCtx.Provider>;
}
