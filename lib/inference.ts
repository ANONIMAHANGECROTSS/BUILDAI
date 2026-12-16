"use client";

// Inferensi VoidAlpha — sampling sungguhan dari bobot checkpoint hasil training.
// Ini forward pass neural net asli, bukan template/response palsu.

import { CharMLP, type Snapshot, DEFAULT_CFG } from "./engine";

export function modelFromSnapshot(s: Snapshot): CharMLP {
  const m = new CharMLP(
    s.vocab,
    { ...DEFAULT_CFG, k: s.k, emb: s.emb, hidden: s.hidden },
    1
  );
  m.E.set(s.E);
  m.W1.set(s.W1);
  m.b1.set(s.b1);
  m.W2.set(s.W2);
  m.b2.set(s.b2);
  return m;
}

export function generateReply(
  weights: Snapshot,
  userText: string,
  temperature = 0.8,
  maxChars = 140
): string {
  const model = modelFromSnapshot(weights);
  const map = new Map(model.vocab.map((c, i) => [c, i]));

  // samakan domain input dengan korpus (lowercase, buang karakter tak dikenal)
  const cleaned = userText
    .toLowerCase()
    .split("")
    .filter((c) => map.has(c))
    .join("")
    .trim();

  const template = `q: ${cleaned || "halo"}\na: `;
  const ctx: number[] = [];
  for (const ch of template) {
    const id = map.get(ch) ?? 0;
    ctx.push(id);
    if (ctx.length > model.cfg.k) ctx.shift();
  }
  while (ctx.length < model.cfg.k) ctx.unshift(0);

  let out = "";
  for (let i = 0; i < maxChars; i++) {
    const next = model.sampleNext(ctx, temperature, Math.random());
    const ch = model.vocab[next];
    if (ch === "\n") break;
    out += ch;
    ctx.push(next);
    if (ctx.length > model.cfg.k) ctx.shift();
  }
  return out.trim();
}
