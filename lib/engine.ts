// VoidAlpha engine — neural net char-level NYATA (bukan dummy):
// embedding → hidden tanh → softmax, dilatih dengan cross-entropy,
// backpropagation manual + optimizer Adam. Semua matematika di sini sungguhan.

export interface EngineCfg {
  k: number; // panjang konteks (token)
  emb: number; // dimensi embedding
  hidden: number; // neuron hidden layer
  batch: number;
  lr: number;
}

export const DEFAULT_CFG: EngineCfg = { k: 8, emb: 16, hidden: 192, batch: 64, lr: 3e-3 };

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildVocab(text: string): string[] {
  const set = new Set(text.split(""));
  return Array.from(set).sort();
}

export interface Datasets {
  ids: Int32Array;
  vocab: string[];
  trainN: number; // jumlah contoh train
  valN: number; // jumlah contoh val (10% terakhir, tak pernah dilatih)
  totalN: number;
}

export function buildDataset(text: string, k: number): Datasets {
  const vocab = buildVocab(text);
  const map = new Map(vocab.map((c, i) => [c, i]));
  const ids = new Int32Array(text.length);
  for (let i = 0; i < text.length; i++) ids[i] = map.get(text[i]) ?? 0;
  const totalN = Math.max(0, text.length - k);
  const trainN = Math.floor(totalN * 0.9);
  return { ids, vocab, trainN, valN: totalN - trainN, totalN };
}

export interface Snapshot {
  v: 1;
  vocab: string[];
  k: number;
  emb: number;
  hidden: number;
  E: number[];
  W1: number[];
  b1: number[];
  W2: number[];
  b2: number[];
}

const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

export class CharMLP {
  vocab: string[];
  cfg: EngineCfg;
  V: number;
  D: number; // k*emb

  E: Float32Array;
  W1: Float32Array;
  b1: Float32Array;
  W2: Float32Array;
  b2: Float32Array;

  // momen Adam
  private mE: Float32Array; private vE: Float32Array;
  private mW1: Float32Array; private vW1: Float32Array;
  private mb1: Float32Array; private vb1: Float32Array;
  private mW2: Float32Array; private vW2: Float32Array;
  private mb2: Float32Array; private vb2: Float32Array;
  private t = 0;

  // scratch (ukuran batch tetap)
  private B: number;
  private xs: Int32Array;
  private ys: Int32Array;
  private embcat: Float32Array;
  private hpre: Float32Array;
  private h: Float32Array;
  private logits: Float32Array;
  private probs: Float32Array;
  private dlogits: Float32Array;
  private dh: Float32Array;
  private dhpre: Float32Array;
  private dembcat: Float32Array;
  private gE: Float32Array;
  private gW1: Float32Array;
  private gb1: Float32Array;
  private gW2: Float32Array;
  private gb2: Float32Array;

  rng: () => number;

  constructor(vocab: string[], cfg: EngineCfg = DEFAULT_CFG, seed = 1337) {
    this.vocab = vocab;
    this.cfg = cfg;
    this.V = vocab.length;
    this.D = cfg.k * cfg.emb;
    this.rng = mulberry32(seed);

    const rand = (scale: number) => {
      // Box-Muller sederhana
      const u = Math.max(1e-9, this.rng());
      const v = this.rng();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * scale;
    };

    this.E = new Float32Array(this.V * cfg.emb);
    this.W1 = new Float32Array(this.D * cfg.hidden);
    this.b1 = new Float32Array(cfg.hidden);
    this.W2 = new Float32Array(cfg.hidden * this.V);
    this.b2 = new Float32Array(this.V);

    for (let i = 0; i < this.E.length; i++) this.E[i] = rand(0.08);
    const s1 = Math.sqrt(2 / (this.D + cfg.hidden)); // Xavier untuk tanh
    for (let i = 0; i < this.W1.length; i++) this.W1[i] = rand(s1);
    const s2 = Math.sqrt(2 / (cfg.hidden + this.V));
    for (let i = 0; i < this.W2.length; i++) this.W2[i] = rand(s2);

    this.mE = new Float32Array(this.E.length); this.vE = new Float32Array(this.E.length);
    this.mW1 = new Float32Array(this.W1.length); this.vW1 = new Float32Array(this.W1.length);
    this.mb1 = new Float32Array(this.b1.length); this.vb1 = new Float32Array(this.b1.length);
    this.mW2 = new Float32Array(this.W2.length); this.vW2 = new Float32Array(this.W2.length);
    this.mb2 = new Float32Array(this.b2.length); this.vb2 = new Float32Array(this.b2.length);

    this.B = cfg.batch;
    this.xs = new Int32Array(this.B * cfg.k);
    this.ys = new Int32Array(this.B);
    this.embcat = new Float32Array(this.B * this.D);
    this.hpre = new Float32Array(this.B * cfg.hidden);
    this.h = new Float32Array(this.B * cfg.hidden);
    this.logits = new Float32Array(this.B * this.V);
    this.probs = new Float32Array(this.B * this.V);
    this.dlogits = new Float32Array(this.B * this.V);
    this.dh = new Float32Array(this.B * cfg.hidden);
    this.dhpre = new Float32Array(this.B * cfg.hidden);
    this.dembcat = new Float32Array(this.B * this.D);
    this.gE = new Float32Array(this.E.length);
    this.gW1 = new Float32Array(this.W1.length);
    this.gb1 = new Float32Array(this.b1.length);
    this.gW2 = new Float32Array(this.W2.length);
    this.gb2 = new Float32Array(this.b2.length);
  }

  get paramCount(): number {
    return this.E.length + this.W1.length + this.b1.length + this.W2.length + this.b2.length;
  }

  /** ambil minibatch acak dari data train (posisi < trainN) */
  sampleBatch(data: Datasets) {
    const { ids, trainN } = data;
    const k = this.cfg.k;
    for (let b = 0; b < this.B; b++) {
      const pos = Math.floor(this.rng() * (trainN - 1));
      for (let j = 0; j < k; j++) this.xs[b * k + j] = ids[pos + j];
      this.ys[b] = ids[pos + k];
    }
  }

  /** satu step pelatihan: forward + backward + Adam. return loss batch. */
  trainStep(data: Datasets, lr: number): number {
    const { k, emb, hidden: H, batch: B } = this.cfg;
    const V = this.V, D = this.D;
    this.sampleBatch(data);
    const { xs, ys, embcat, hpre, h, logits, probs } = this;

    // ---- forward ----
    for (let b = 0; b < B; b++) {
      for (let j = 0; j < k; j++) {
        const x = xs[b * k + j];
        for (let e = 0; e < emb; e++) embcat[b * D + j * emb + e] = this.E[x * emb + e];
      }
    }
    for (let b = 0; b < B; b++) {
      const hRow = b * H;
      for (let hh = 0; hh < H; hh++) hpre[hRow + hh] = this.b1[hh];
      for (let i = 0; i < D; i++) {
        const v = embcat[b * D + i];
        if (v === 0) continue;
        const base = i * H;
        for (let hh = 0; hh < H; hh++) hpre[hRow + hh] += v * this.W1[base + hh];
      }
      for (let hh = 0; hh < H; hh++) {
        const z = hpre[hRow + hh];
        h[hRow + hh] = z < -20 ? -1 : z > 20 ? 1 : Math.tanh(z);
      }
    }
    for (let b = 0; b < B; b++) {
      const lRow = b * V;
      for (let v = 0; v < V; v++) logits[lRow + v] = this.b2[v];
      for (let hh = 0; hh < H; hh++) {
        const hv = h[b * H + hh];
        if (hv === 0) continue;
        const base = hh * V;
        for (let v = 0; v < V; v++) logits[lRow + v] += hv * this.W2[base + v];
      }
    }
    // softmax + cross-entropy
    let loss = 0;
    for (let b = 0; b < B; b++) {
      const lRow = b * V;
      let max = -Infinity;
      for (let v = 0; v < V; v++) if (logits[lRow + v] > max) max = logits[lRow + v];
      let sum = 0;
      for (let v = 0; v < V; v++) {
        const e = Math.exp(logits[lRow + v] - max);
        probs[lRow + v] = e; sum += e;
      }
      for (let v = 0; v < V; v++) probs[lRow + v] /= sum;
      loss += -Math.log(Math.max(1e-9, probs[lRow + ys[b]]));
    }
    loss /= B;

    // ---- backward ----
    const { dlogits, dh, dhpre, dembcat, gE, gW1, gb1, gW2, gb2 } = this;
    dlogits.fill(0); dh.fill(0); dhpre.fill(0); dembcat.fill(0);
    gE.fill(0); gW1.fill(0); gb1.fill(0); gW2.fill(0); gb2.fill(0);

    // dlogits = (softmax - onehot) / B
    for (let b = 0; b < B; b++) {
      const lRow = b * V;
      for (let v = 0; v < V; v++) dlogits[lRow + v] = probs[lRow + v] / B;
      dlogits[lRow + ys[b]] -= 1 / B;
    }
    // gb2
    for (let v = 0; v < V; v++) {
      let acc = 0;
      for (let b = 0; b < B; b++) acc += dlogits[b * V + v];
      gb2[v] = acc;
    }
    // gW2 dan dh
    for (let b = 0; b < B; b++) {
      const lRow = b * V;
      for (let hh = 0; hh < H; hh++) {
        const hv = h[b * H + hh];
        const w2row = hh * V;
        let acc = 0;
        for (let v = 0; v < V; v++) {
          const dl = dlogits[lRow + v];
          gW2[w2row + v] += hv * dl;
          acc += dl * this.W2[w2row + v];
        }
        dh[b * H + hh] = acc;
      }
    }
    // dhpre = dh * (1 - h^2)
    for (let b = 0; b < B; b++) {
      for (let hh = 0; hh < H; hh++) {
        const hv = h[b * H + hh];
        dhpre[b * H + hh] = dh[b * H + hh] * (1 - hv * hv);
      }
    }
    // gb1
    for (let hh = 0; hh < H; hh++) {
      let acc = 0;
      for (let b = 0; b < B; b++) acc += dhpre[b * H + hh];
      gb1[hh] = acc;
    }
    // gW1 dan dembcat
    for (let b = 0; b < B; b++) {
      for (let i = 0; i < D; i++) {
        const e = embcat[b * D + i];
        const base = i * H;
        let acc = 0;
        for (let hh = 0; hh < H; hh++) {
          const gp = dhpre[b * H + hh];
          gW1[base + hh] += e * gp;
          acc += gp * this.W1[base + hh];
        }
        dembcat[b * D + i] = acc;
      }
    }
    // dembcat → dE (scatter ke embedding)
    for (let b = 0; b < B; b++) {
      for (let j = 0; j < k; j++) {
        const x = xs[b * k + j];
        for (let e = 0; e < emb; e++) {
          gE[x * emb + e] += dembcat[b * D + j * emb + e];
        }
      }
    }

    // ---- Adam ----
    this.t++;
    const b1 = 0.9, b2 = 0.999, eps = 1e-8;
    const bc1 = 1 - Math.pow(b1, this.t);
    const bc2 = 1 - Math.pow(b2, this.t);
    const adam = (
      p: Float32Array, m: Float32Array, v: Float32Array, g: Float32Array
    ) => {
      for (let i = 0; i < p.length; i++) {
        const gi = g[i];
        m[i] = b1 * m[i] + (1 - b1) * gi;
        v[i] = b2 * v[i] + (1 - b2) * gi * gi;
        p[i] -= (lr * (m[i] / bc1)) / (Math.sqrt(v[i] / bc2) + eps);
      }
    };
    adam(this.E, this.mE, this.vE, gE);
    adam(this.W1, this.mW1, this.vW1, gW1);
    adam(this.b1, this.mb1, this.vb1, gb1);
    adam(this.W2, this.mW2, this.vW2, gW2);
    adam(this.b2, this.mb2, this.vb2, gb2);

    return loss;
  }

  /** loss validasi: contoh val (10% terakhir data) tak pernah dilatih */
  evalLoss(data: Datasets, sampleCount = 384): number {
    const { ids, trainN, totalN } = data;
    const k = this.cfg.k, H = this.cfg.hidden, emb = this.cfg.emb;
    const V = this.V, D = this.D;
    const B = 256;
    const embcat = new Float32Array(B * D);
    const hpre = new Float32Array(B * H);
    const logits = new Float32Array(V);
    const valCount = Math.min(totalN - trainN, sampleCount);
    if (valCount <= 0) return NaN;
    let total = 0;
    for (let start = 0; start < valCount; start += B) {
      const bsz = Math.min(B, valCount - start);
      for (let b = 0; b < bsz; b++) {
        const pos = trainN + start + b;
        for (let j = 0; j < k; j++) {
          const x = ids[pos + j];
          for (let e = 0; e < emb; e++) embcat[b * D + j * emb + e] = this.E[x * emb + e];
        }
      }
      for (let b = 0; b < bsz; b++) {
        for (let hh = 0; hh < H; hh++) hpre[b * H + hh] = this.b1[hh];
        for (let i = 0; i < D; i++) {
          const v = embcat[b * D + i];
          if (v === 0) continue;
          const base = i * H;
          for (let hh = 0; hh < H; hh++) hpre[b * H + hh] += v * this.W1[base + hh];
        }
      }
      for (let b = 0; b < bsz; b++) {
        for (let v = 0; v < V; v++) logits[v] = this.b2[v];
        for (let hh = 0; hh < H; hh++) {
          const hv = Math.tanh(hpre[b * H + hh]);
          const w2row = hh * V;
          for (let v = 0; v < V; v++) logits[v] += hv * this.W2[w2row + v];
        }
        const pos = trainN + start + b;
        const y = ids[pos + k];
        let max = -Infinity;
        for (let v = 0; v < V; v++) if (logits[v] > max) max = logits[v];
        let sum = 0;
        for (let v = 0; v < V; v++) sum += Math.exp(logits[v] - max);
        total += -(logits[y] - max - Math.log(sum));
      }
    }
    return total / valCount;
  }

  /** sampling 1 karakter berikutnya dari konteks (inference) */
  sampleNext(ctxIds: number[], temperature: number, rand01: number): number {
    const k = this.cfg.k, H = this.cfg.hidden, emb = this.cfg.emb;
    const V = this.V, D = this.D;
    const embcat = new Float32Array(D);
    for (let j = 0; j < k; j++) {
      const x = ctxIds[j];
      for (let e = 0; e < emb; e++) embcat[j * emb + e] = this.E[x * emb + e];
    }
    const hpre = new Float32Array(H);
    for (let hh = 0; hh < H; hh++) hpre[hh] = this.b1[hh];
    for (let i = 0; i < D; i++) {
      const v = embcat[i];
      if (v === 0) continue;
      const base = i * H;
      for (let hh = 0; hh < H; hh++) hpre[hh] += v * this.W1[base + hh];
    }
    const logits = new Float32Array(V);
    for (let v = 0; v < V; v++) logits[v] = this.b2[v];
    for (let hh = 0; hh < H; hh++) {
      const hv = Math.tanh(hpre[hh]);
      const w2row = hh * V;
      for (let v = 0; v < V; v++) logits[v] += hv * this.W2[w2row + v];
    }
    const t = Math.max(0.05, temperature);
    let max = -Infinity;
    for (let v = 0; v < V; v++) { const s = logits[v] / t; if (s > max) max = s; }
    let sum = 0;
    const ex = new Float32Array(V);
    for (let v = 0; v < V; v++) { ex[v] = Math.exp(logits[v] / t - max); sum += ex[v]; }
    let r = rand01 * sum;
    for (let v = 0; v < V; v++) {
      r -= ex[v];
      if (r <= 0) return v;
    }
    return V - 1;
  }

  snapshot(): Snapshot {
    return {
      v: 1,
      vocab: this.vocab,
      k: this.cfg.k,
      emb: this.cfg.emb,
      hidden: this.cfg.hidden,
      E: Array.from(this.E, r5),
      W1: Array.from(this.W1, r5),
      b1: Array.from(this.b1, r5),
      W2: Array.from(this.W2, r5),
      b2: Array.from(this.b2, r5),
    };
  }
}
