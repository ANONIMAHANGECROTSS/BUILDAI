"use client";

// TERMINAL v2 — log & statistik training SERVER (Supabase). Training jalan
// di database; halaman ini hanya menampilkan kondisi terkini via polling.

import { useEffect, useRef, useState } from "react";
import { useTraining } from "../TrainingProvider";
import { IOSSwitch, StatChip } from "../ui";
import { PowerIcon, ResetIcon } from "../icons";
import { fmtElapsed, fmtInt, fmtLogClock } from "@/lib/format";

function Sparkline({ data }: { data: number[] }) {
  const w = 300;
  const h = 46;
  if (data.length < 2) {
    return (
      <div className="mono flex h-[46px] items-center text-[11px] text-[#98989F]">
        menunggu data loss dari server…
      </div>
    );
  }
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const pts = data
    .map(
      (v, i) =>
        `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 5 - ((v - min) / range) * (h - 10)).toFixed(1)}`
    )
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[46px] w-full" preserveAspectRatio="none">
      <polyline
        points={pts}
        fill="none"
        stroke="#E6E6EC"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.9"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function TerminalView({ active }: { active: boolean }) {
  const { stats, logs, running, ready, lossHistory, pause, resume, reset } = useTraining();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [stick, setStick] = useState(true);

  useEffect(() => {
    if (!stick) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs, stick, active]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    setStick(atBottom);
  };

  const s = stats;

  return (
    <div className={active ? "anim-view" : "hidden"}>
      <div className="space-y-3">
        {/* statistik dari server */}
        <div className="grid grid-cols-3 gap-2">
          <StatChip label="Epoch" value={s ? String(s.epoch) : "—"} />
          <StatChip label="Step" value={s ? fmtInt(s.step) : "—"} />
          <StatChip label="Loss (train)" value={s && s.loss != null ? s.loss.toFixed(3) : "—"} />
          <StatChip label="Loss (val)" value={s && s.val != null ? s.val.toFixed(3) : "—"} />
          <StatChip label="Speed" value={s ? `${(s.ex_per_sec / 1000).toFixed(1)}k` : "—"} sub="contoh/detik" />
          <StatChip label="Parameter" value={s && s.params ? fmtInt(s.params) : "—"} sub="bobot trainable" />
        </div>

        {/* kontrol latihan ON/OFF — engine di server */}
        <div className="flex items-center justify-between rounded-[22px] bg-[#1E1E22] px-4 py-3">
          <div className="flex items-center gap-3">
            <span
              className={`grid h-[36px] w-[36px] place-items-center rounded-full ${
                running ? "bg-[#34C759]/[0.16] text-[#5AC8FA]" : "bg-white/[0.05] text-[#7C7C84]"
              }`}
            >
              <PowerIcon className="h-[19px] w-[19px]" />
            </span>
            <div>
              <div className="text-[14px] font-semibold leading-[1.25]">
                Latihan {running ? "Aktif" : "Dijeda"}
              </div>
              <div className="text-[11.5px] text-[#8E8E93]">
                {running
                  ? s
                    ? `engine server · epoch ${s.epoch} · aktif ${fmtElapsed(s.active_ms)}`
                    : "menghubungkan engine server…"
                  : "VoidAlpha menunggu perintah"}
              </div>
            </div>
          </div>
          <IOSSwitch on={running} onChange={(v) => (v ? void resume() : void pause())} label="Toggle latihan" />
        </div>

        {/* kurva loss + progres epoch */}
        <div className="rounded-[22px] bg-[#1E1E22] px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between">
            <div className="text-[12.5px] font-semibold">Kurva loss (EMA)</div>
            <div className="mono text-[10.5px] tabular-nums text-[#8E8E93]">
              {s && s.loss != null ? `${s.loss.toFixed(3)}` : ""}
            </div>
          </div>
          <Sparkline data={lossHistory} />
          <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full rounded-full bg-[#E6E6EC] transition-[width] duration-500 ease-out"
              style={{ width: `${Math.round((s?.progress ?? 0) * 100)}%` }}
            />
          </div>
          <div className="mono mt-1 text-[10px] tabular-nums text-[#8E8E93]">
            progres epoch berikutnya · engine aktif {fmtElapsed(s?.active_ms ?? 0)} — jalan terus walau web ditutup
          </div>
        </div>

        {/* konsol log */}
        <div className="overflow-hidden rounded-[22px] bg-[#141416] shadow-[0_16px_44px_rgba(0,0,0,0.25)]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={`h-[7px] w-[7px] rounded-full ${
                  running ? "bg-[#30D158] pulse-dot" : "bg-[#5A5A60]"
                }`}
              />
              <span className="text-[12px] font-semibold text-[#E8E8ED]">Log Pelatihan</span>
              <span className="mono text-[10px] tabular-nums text-[#7C7C84]">
                server · {fmtElapsed(s?.active_ms ?? 0)}
              </span>
            </div>
            <button
              onClick={() => void reset()}
              title="Reset model (inisialisasi ulang bobot)"
              className="flex items-center gap-1.5 rounded-full border border-white/[0.1] px-2.5 py-[5px] text-[10.5px] font-medium text-[#B9B9C0] transition-colors hover:border-white/25 active:scale-95"
            >
              <ResetIcon className="h-[12px] w-[12px]" />
              reset
            </button>
          </div>
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="thin-scroll mono h-[44vh] overflow-y-auto px-4 py-3 text-[11.5px] leading-[1.62]"
          >
            {!ready ? (
              <div className="text-[#8A8A92]">
                engine server belum terpasang — jalankan script SQL terbaru di Supabase SQL Editor.
              </div>
            ) : logs.length === 0 ? (
              <div className="text-[#7C7C84]">menunggu detak pertama dari server…</div>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="anim-line whitespace-pre-wrap">
                  <span className="text-[#616168]">{fmtLogClock(l.at)}</span>
                  <span className="mx-[7px] text-[#3F3F46]">·</span>
                  <span className={l.text.startsWith("val loss") ? "text-[#7DE08A]" : "text-[#D9D9E0]"}>
                    {l.text}
                  </span>
                </div>
              ))
            )}
          </div>
          {!stick ? (
            <button
              onClick={() => {
                setStick(true);
                const el = scrollRef.current;
                if (el) el.scrollTop = el.scrollHeight;
              }}
              className="mono w-full border-t border-white/[0.07] px-4 py-2 text-left text-[10px] text-[#7C7C84]"
            >
              auto-scroll berhenti — klik untuk lanjut mengikuti log
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
