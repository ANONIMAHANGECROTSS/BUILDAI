"use client";

// Trainer — jembatan UI ↔ worker pelatihan. Kalau worker gagal dimuat bundler,
// otomatis fallback ke main-thread time-sliced (tetap real, hanya lebih berat).

import type { Snapshot, Datasets, CharMLP } from "./engine";
import { DEFAULT_CFG } from "./engine";
import { CORPUS } from "./corpus";

export interface TrainStats {
  epoch: number;
  step: number;
  loss: number | null;
  val: number | null;
  lr: number;
  exPerSec: number;
  elapsedMs: number;
  progress: number;
  params: number;
  vocabSize: number;
  trainN: number;
  valN: number;
  corpusChars: number;
}

export interface LogLine {
  text: string;
  at: number; // ms sejak mulai
}

export interface SnapshotResult {
  weights: Snapshot;
  epoch: number;
  step: number;
  loss: number | null;
  val_loss: number | null;
  vocab: string;
  created_at: string;
}

type WMsg =
  | ({ type: "log"; at: number; text: string } | Record<string, unknown>) & {
      type: string;
    };

export class Trainer {
  private worker: Worker | null = null;
  private gotMessage = false;
  private usingFallback = false;
  private snapReq = 0;
  private snapWaiters = new Map<number, (r: SnapshotResult) => void>();

  // state fallback
  private fbModel?: CharMLP;
  private fbData?: Datasets;
  private fbRunning = false;
  private fbStep = 0;
  private fbSeen = 0;
  private fbEma: number | null = null;
  private fbVal: number | null = null;
  private fbBestVal = Infinity;
  private fbStart = 0;
  private fbLastLogEpoch = -1;

  onStats: ((s: TrainStats) => void) | null = null;
  onLog: ((l: LogLine) => void) | null = null;
  onState: ((running: boolean) => void) | null = null;

  get isFallback() {
    return this.usingFallback;
  }

  start() {
    try {
      this.worker = new Worker(new URL("./train.worker.ts", import.meta.url));
      this.worker.onmessage = (e: MessageEvent) => {
        this.gotMessage = true;
        this.dispatch(e.data as WMsg & { type: string });
      };
      this.worker.onerror = () => {
        if (!this.gotMessage) {
          this.worker?.terminate();
          this.worker = null;
          this.startFallback();
        }
      };
      this.worker.postMessage({ type: "boot" });
    } catch {
      this.startFallback();
    }
  }

  private dispatch(m: { type: string; [k: string]: unknown }) {
    if (m.type === "stats") {
      this.onStats?.(m as unknown as TrainStats);
    } else if (m.type === "log") {
      this.onLog?.({ text: m.text as string, at: m.at as number });
    } else if (m.type === "state") {
      this.onState?.(m.running as boolean);
    } else if (m.type === "snapshot") {
      const w = this.snapWaiters.get(m.reqId as number);
      if (w) {
        this.snapWaiters.delete(m.reqId as number);
        w(m.data as unknown as SnapshotResult);
      }
    }
  }

  pause() {
    if (this.usingFallback) {
      if (!this.fbRunning) return;
      this.fbRunning = false;
      this.onState?.(false);
      this.fbLog("latihan dijeda oleh developer");
      return;
    }
    this.worker?.postMessage({ type: "pause" });
  }

  resume() {
    if (this.usingFallback) {
      if (this.fbRunning) return;
      this.fbRunning = true;
      this.onState?.(true);
      this.fbLog("latihan dilanjutkan");
      this.fbTick();
      return;
    }
    this.worker?.postMessage({ type: "resume" });
  }

  reset() {
    if (this.usingFallback) {
      this.fbInit();
      this.fbLog("model direset — bobot diinisialisasi ulang");
      if (this.fbRunning) this.fbTick();
      return;
    }
    this.worker?.postMessage({ type: "reset" });
  }

  async getSnapshot(): Promise<SnapshotResult> {
    if (this.usingFallback && this.fbModel) {
      const s = this.fbModel.snapshot();
      return {
        weights: s,
        epoch: Math.floor(this.fbSeen / this.fbData!.trainN),
        step: this.fbStep,
        loss: this.fbEma,
        val_loss: this.fbVal,
        vocab: this.fbModel.vocab.join(""),
        created_at: new Date().toISOString(),
      };
    }
    return new Promise<SnapshotResult>((resolve) => {
      const reqId = ++this.snapReq;
      this.snapWaiters.set(reqId, resolve);
      this.worker?.postMessage({ type: "snapshot", reqId });
      setTimeout(() => {
        if (this.snapWaiters.has(reqId)) {
          this.snapWaiters.delete(reqId);
          resolve(null as unknown as SnapshotResult);
        }
      }, 4000);
    });
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
  }

  // ---------- fallback main-thread ----------
  private async startFallback() {
    if (this.usingFallback) return;
    this.usingFallback = true;
    const eng = await import("./engine");
    this.fbData = eng.buildDataset(CORPUS, DEFAULT_CFG.k);
    this.fbModel = new eng.CharMLP(this.fbData.vocab, DEFAULT_CFG, Math.floor(Math.random() * 1e9));
    this.fbStart = Date.now();
    this.fbLog(`init VoidAlpha (fallback main-thread) · ${this.fbModel.paramCount.toLocaleString("en-US")} parameter · korpus ${CORPUS.length} karakter`);
    this.fbLog("training dimulai — VoidAlpha belajar dari korpus");
    this.fbRunning = true;
    this.onState?.(true);
    this.fbTick();
  }

  private fbLog(text: string) {
    this.onLog?.({ text, at: Date.now() - this.fbStart });
  }

  private fbInit() {
    this.fbStep = 0; this.fbSeen = 0; this.fbEma = null;
    this.fbVal = null; this.fbBestVal = Infinity; this.fbStart = Date.now();
    this.fbLastLogEpoch = -1;
    if (this.fbModel) {
      const seed = Math.floor(Math.random() * 1e9);
      // re-init via konstruktor baru
      import("./engine").then((eng) => {
        this.fbModel = new eng.CharMLP(this.fbData!.vocab, DEFAULT_CFG, seed);
      });
    }
  }

  private fbTick() {
    if (!this.usingFallback || !this.fbRunning || !this.fbModel || !this.fbData) return;
    const t0 = performance.now();
    const lr = DEFAULT_CFG.lr * Math.pow(0.98, Math.floor(this.fbStep / 400));
    let loss = 0;
    for (let i = 0; i < 2; i++) {
      loss = this.fbModel.trainStep(this.fbData, lr);
      this.fbStep++;
      this.fbSeen += DEFAULT_CFG.batch;
      this.fbEma = this.fbEma == null ? loss : this.fbEma * 0.94 + loss * 0.06;
    }
    const dt = performance.now() - t0;
    const exPerSec = (2 * DEFAULT_CFG.batch) / Math.max(0.001, dt / 1000);
    if (this.fbStep % 240 < 2) {
      this.fbVal = this.fbModel.evalLoss(this.fbData, 384);
      if (this.fbVal < this.fbBestVal - 1e-4) {
        this.fbBestVal = this.fbVal;
        this.fbLog(`val loss ${this.fbVal.toFixed(3)} — terbaik sejauh ini`);
      }
    }
    this.onStats?.({
      epoch: Math.floor(this.fbSeen / this.fbData.trainN),
      step: this.fbStep,
      loss: this.fbEma,
      val: this.fbVal,
      lr,
      exPerSec,
      elapsedMs: Date.now() - this.fbStart,
      progress: (this.fbSeen % this.fbData.trainN) / this.fbData.trainN,
      params: this.fbModel.paramCount,
      vocabSize: this.fbModel.V,
      trainN: this.fbData.trainN,
      valN: this.fbData.valN,
      corpusChars: CORPUS.length,
    });
    const epoch = Math.floor(this.fbSeen / this.fbData.trainN);
    if (epoch !== this.fbLastLogEpoch) {
      this.fbLastLogEpoch = epoch;
      const val = this.fbVal == null ? "" : ` · val ${this.fbVal.toFixed(3)}`;
      this.fbLog(`epoch ${String(epoch).padStart(3, "0")} · step ${String(this.fbStep).padStart(4, "0")} · loss ${(this.fbEma ?? loss).toFixed(3)}${val} · ${(exPerSec / 1000).toFixed(1)}k ex/s`);
    }
    setTimeout(() => this.fbTick(), 0);
  }
}
