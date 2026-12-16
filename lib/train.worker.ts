// Worker pelatihan VoidAlpha — semua backpropagation berat berjalan di sini
// supaya UI tetap 60fps mulus. Bukan dummy: gradien dihitung dari data nyata.

import { CORPUS } from "./corpus";
import {
  CharMLP,
  DEFAULT_CFG,
  buildDataset,
  type Datasets,
  type Snapshot,
} from "./engine";

const post = (m: unknown) => (self as unknown as { postMessage: (m: unknown) => void }).postMessage(m);

let model: CharMLP;
let data: Datasets;
let running = false;
let booted = false;
let step = 0;
let examplesSeen = 0;
let emaLoss: number | null = null;
let lastValLoss: number | null = null;
let bestVal = Infinity;
let startTs = 0;
let totalPausedMs = 0;
let pauseTs = 0;
let lastLogEpoch = -1;

const fmtInt = (n: number) => n.toLocaleString("en-US");

function elapsedMs(): number {
  const now = running ? Date.now() : pauseTs;
  return now - startTs - totalPausedMs;
}

function currentLr(): number {
  return DEFAULT_CFG.lr * Math.pow(0.98, Math.floor(step / 400));
}

function init(seed: number) {
  data = buildDataset(CORPUS, DEFAULT_CFG.k);
  model = new CharMLP(data.vocab, DEFAULT_CFG, seed);
  step = 0;
  examplesSeen = 0;
  emaLoss = null;
  lastValLoss = null;
  bestVal = Infinity;
  startTs = Date.now();
  totalPausedMs = 0;
  lastLogEpoch = -1;
  post({
    type: "log",
    at: 0,
    text: `init VoidAlpha · arsitektur mlp(k=${DEFAULT_CFG.k}, emb=${DEFAULT_CFG.emb}, hidden=${DEFAULT_CFG.hidden}) · ${fmtInt(model.paramCount)} parameter`,
  });
  post({
    type: "log",
    at: 0,
    text: `korpus ${fmtInt(CORPUS.length)} karakter · vocab ${model.V} token · data ${fmtInt(data.trainN)} train / ${fmtInt(data.valN)} val (10% tidak pernah dilatih)`,
  });
  post({
    type: "log",
    at: 0,
    text: `optimizer adam (lr awal ${DEFAULT_CFG.lr.toFixed(4)}, decay 0.98/400 step) · batch ${DEFAULT_CFG.batch} · loss cross-entropy`,
  });
}

function postStats(exPerSec: number) {
  const epoch = Math.floor(examplesSeen / data.trainN);
  post({
    type: "stats",
    epoch,
    step,
    loss: emaLoss,
    val: lastValLoss,
    lr: currentLr(),
    exPerSec,
    elapsedMs: elapsedMs(),
    progress: (examplesSeen % data.trainN) / data.trainN,
    params: model.paramCount,
    vocabSize: model.V,
    trainN: data.trainN,
    valN: data.valN,
    corpusChars: CORPUS.length,
  });
}

function tick() {
  if (!running) return;
  const BURST = 6;
  const t0 = performance.now();
  let lastLoss = 0;
  for (let i = 0; i < BURST; i++) {
    lastLoss = model.trainStep(data, currentLr());
    step++;
    examplesSeen += DEFAULT_CFG.batch;
    emaLoss = emaLoss == null ? lastLoss : emaLoss * 0.94 + lastLoss * 0.06;
  }
  const dt = performance.now() - t0;
  const exPerSec = (BURST * DEFAULT_CFG.batch) / Math.max(0.001, dt / 1000);

  // evaluasi validasi setiap ~240 step
  if (step % 240 < BURST) {
    lastValLoss = model.evalLoss(data, 384);
    if (lastValLoss < bestVal - 1e-4) {
      bestVal = lastValLoss;
      post({
        type: "log",
        at: elapsedMs(),
        text: `val loss ${lastValLoss.toFixed(3)} — terbaik sejauh ini`,
      });
    }
  }

  postStats(exPerSec);

  const epoch = Math.floor(examplesSeen / data.trainN);
  if (epoch !== lastLogEpoch) {
    lastLogEpoch = epoch;
    const val = lastValLoss == null ? "" : ` · val ${lastValLoss.toFixed(3)}`;
    post({
      type: "log",
      at: elapsedMs(),
      text: `epoch ${String(epoch).padStart(3, "0")} · step ${String(step).padStart(4, "0")} · loss ${(emaLoss ?? lastLoss).toFixed(3)}${val} · ${(exPerSec / 1000).toFixed(1)}k ex/s`,
    });
  }

  setTimeout(tick, 0);
}

(self as unknown as { onmessage: ((e: MessageEvent) => void) | null }).onmessage = (e: MessageEvent) => {
  const msg = e.data as { type: string; seed?: number; reqId?: number };
  switch (msg.type) {
    case "boot": {
      if (booted) return;
      booted = true;
      init(msg.seed ?? Math.floor(Math.random() * 1e9));
      post({ type: "log", at: 0, text: "training dimulai — VoidAlpha belajar dari korpus" });
      running = true;
      post({ type: "state", running: true });
      tick();
      break;
    }
    case "pause": {
      if (!running) return;
      running = false;
      pauseTs = Date.now();
      post({ type: "log", at: elapsedMs(), text: "latihan dijeda oleh developer" });
      post({ type: "state", running: false });
      break;
    }
    case "resume": {
      if (running) return;
      totalPausedMs += Date.now() - pauseTs;
      running = true;
      post({ type: "log", at: elapsedMs(), text: "latihan dilanjutkan" });
      post({ type: "state", running: true });
      tick();
      break;
    }
    case "reset": {
      const wasRunning = running;
      running = false;
      init(Math.floor(Math.random() * 1e9));
      post({ type: "log", at: 0, text: "model direset — bobot diinisialisasi ulang" });
      if (wasRunning) {
        running = true;
        post({ type: "state", running: true });
        tick();
      } else {
        post({ type: "state", running: false });
      }
      break;
    }
    case "snapshot": {
      post({
        type: "snapshot",
        reqId: msg.reqId,
        data: {
          weights: model.snapshot() as Snapshot,
          epoch: Math.floor(examplesSeen / data.trainN),
          step,
          loss: emaLoss,
          val_loss: lastValLoss,
          vocab: model.vocab.join(""),
          created_at: new Date().toISOString(),
        },
      });
      break;
    }
  }
};
