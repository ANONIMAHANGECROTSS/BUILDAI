"use client";

// SAVE v2 — snapshot bobot diambil dari ENGINE SERVER (train_state), bukan
// dari browser. Save total → tabel model_checkpoints; save sementara → localStorage.

import { useCallback, useEffect, useState } from "react";
import { useTraining } from "../TrainingProvider";
import { StatChip, Spinner, useToast } from "../ui";
import { AlertIcon, DatabaseIcon, PhoneIcon, RefreshIcon } from "../icons";
import {
  insertCheckpoint,
  checkpointHistory,
  trainSnapshot,
  SupabaseNotReadyError,
  type CheckpointHistoryRow,
} from "@/lib/supabase";
import { TEMP_CHECKPOINT_KEY } from "@/lib/config";
import { fmtDateID, fmtInt } from "@/lib/format";

export function SaveView({ active }: { active: boolean }) {
  const { stats } = useTraining();
  const { show, node } = useToast();

  const [busyTotal, setBusyTotal] = useState(false);
  const [busyTemp, setBusyTemp] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [history, setHistory] = useState<CheckpointHistoryRow[] | null>(null);
  const [historyErr, setHistoryErr] = useState<string | null>(null);
  const [busyHistory, setBusyHistory] = useState(false);
  const [tempInfo, setTempInfo] = useState<string | null>(null);

  const refreshHistory = useCallback(async () => {
    setBusyHistory(true);
    try {
      const rows = await checkpointHistory();
      setHistory(rows);
      setHistoryErr(null);
    } catch (e) {
      setHistory([]);
      setHistoryErr(
        e instanceof SupabaseNotReadyError
          ? "Database belum siap — jalankan dulu script SQL di Supabase."
          : (e as Error).message
      );
    } finally {
      setBusyHistory(false);
    }
  }, []);

  const readTemp = useCallback(() => {
    try {
      const raw = localStorage.getItem(TEMP_CHECKPOINT_KEY);
      if (!raw) return setTempInfo(null);
      const o = JSON.parse(raw) as { epoch?: number; loss?: number };
      setTempInfo(
        `checkpoint sementara tersimpan · epoch ${o.epoch ?? "?"} · loss ${
          typeof o.loss === "number" ? o.loss.toFixed(3) : "?"
        }`
      );
    } catch {
      setTempInfo(null);
    }
  }, []);

  useEffect(() => {
    if (active) {
      void refreshHistory();
      readTemp();
    }
  }, [active, refreshHistory, readTemp]);

  const doSaveTotal = async () => {
    setErr(null);
    setBusyTotal(true);
    try {
      const snap = await trainSnapshot();
      if (!snap || !snap.weights) {
        throw new Error("Server belum punya bobot — aktifkan latihan dulu di terminal.");
      }
      await insertCheckpoint({
        model: "VoidAlpha",
        kind: "total",
        epoch: snap.epoch,
        step: snap.step,
        loss: snap.loss ?? 0,
        val_loss: snap.val_loss,
        vocab: snap.vocab,
        weights: snap.weights,
      });
      show(`Checkpoint epoch ${snap.epoch} tersimpan di database`);
      await refreshHistory();
    } catch (e) {
      const msg =
        e instanceof SupabaseNotReadyError
          ? "Database belum siap — jalankan dulu script SQL di Supabase."
          : (e as Error).message;
      setErr(msg);
      show(msg, "err");
    } finally {
      setBusyTotal(false);
    }
  };

  const doSaveTemp = async () => {
    setErr(null);
    setBusyTemp(true);
    try {
      const snap = await trainSnapshot();
      if (!snap || !snap.weights) {
        throw new Error("Server belum punya bobot — aktifkan latihan dulu di terminal.");
      }
      const payload = {
        model: "VoidAlpha",
        kind: "temp",
        epoch: snap.epoch,
        step: snap.step,
        loss: snap.loss,
        val_loss: snap.val_loss,
        vocab: snap.vocab,
        weights: snap.weights,
        created_at: new Date().toISOString(),
      };
      localStorage.setItem(TEMP_CHECKPOINT_KEY, JSON.stringify(payload));
      show(`Checkpoint epoch ${snap.epoch} tersimpan di browser`);
      readTemp();
    } catch (e) {
      const msg = e instanceof SupabaseNotReadyError ? "Server belum siap — jalankan SQL dulu." : (e as Error).message;
      setErr(msg);
      show(msg, "err");
    } finally {
      setBusyTemp(false);
    }
  };

  const s = stats;

  return (
    <div className={active ? "anim-view" : "hidden"}>
      <div className="space-y-3">
        {/* kondisi model di server */}
        <div>
          <div className="mb-2 text-[12.5px] font-semibold text-[#98989F] uppercase tracking-[0.1em]">
            Checkpoint Server Saat Ini
          </div>
          <div className="grid grid-cols-3 gap-2">
            <StatChip label="Epoch" value={s ? String(s.epoch) : "—"} />
            <StatChip label="Step" value={s ? fmtInt(s.step) : "—"} />
            <StatChip label="Loss (train)" value={s && s.loss != null ? s.loss.toFixed(3) : "—"} />
          </div>
        </div>

        {/* pilihan save */}
        <div className="space-y-2.5">
          {/* total */}
          <div className="rounded-[22px] bg-[#1E1E22] p-4">
            <div className="flex items-start gap-3.5">
              <span className="grid h-[42px] w-[42px] flex-none place-items-center rounded-[13px] bg-[#E6E6EC] text-[#101014]">
                <DatabaseIcon className="h-[22px] w-[22px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[15px] font-semibold leading-[1.3]">Save Total</div>
                <div className="mt-0.5 text-[12.5px] leading-[1.45] text-[#8E8E93]">
                  Simpan bobot VoidAlpha dari server ke tabel model_checkpoints — permanen,
                  bisa dibuka kapan pun dari device mana pun.
                </div>
              </div>
            </div>
            <button
              onClick={doSaveTotal}
              disabled={busyTotal}
              className="mt-3.5 flex h-[42px] w-full items-center justify-center gap-2 rounded-[15px] bg-[#E6E6EC] text-[13.5px] font-semibold text-[#101014] transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-55"
            >
              {busyTotal ? <Spinner className="border-black/20 !border-t-black/70" /> : null}
              {busyTotal ? "Menyimpan…" : "Simpan ke Database"}
            </button>
          </div>

          {/* sementara */}
          <div className="rounded-[22px] bg-[#1E1E22] p-4">
            <div className="flex items-start gap-3.5">
              <span className="grid h-[42px] w-[42px] flex-none place-items-center rounded-[13px] bg-white/[0.06] text-[#B9B9C0]">
                <PhoneIcon className="h-[22px] w-[22px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[15px] font-semibold leading-[1.3]">Save Sementara</div>
                <div className="mt-0.5 text-[12.5px] leading-[1.45] text-[#8E8E93]">
                  Simpan di browser ini saja (localStorage) — cepat, tidak masuk database.
                </div>
              </div>
            </div>
            <button
              onClick={doSaveTemp}
              disabled={busyTemp}
              className="mt-3.5 flex h-[42px] w-full items-center justify-center gap-2 rounded-[15px] border border-white/[0.12] bg-transparent text-[13.5px] font-semibold text-[#E6E6EC] transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-55"
            >
              {busyTemp ? <Spinner /> : null}
              {busyTemp ? "Menyimpan…" : "Simpan di Browser"}
            </button>
          </div>
        </div>

        {err ? (
          <div className="anim-shake flex items-start gap-2.5 rounded-[16px] bg-[#FF3B30]/[0.09] px-3.5 py-2.5 text-[12.5px] leading-[1.4] text-[#FF6961]">
            <AlertIcon className="mt-[1px] h-[15px] w-[15px] flex-none" />
            {err}
          </div>
        ) : null}

        {tempInfo ? (
          <div className="rounded-[16px] bg-[#34C759]/[0.09] px-3.5 py-2.5 text-[12px] text-[#7DE08A]">
            {tempInfo}
          </div>
        ) : null}

        {/* riwayat database */}
        <div className="rounded-[22px] bg-[#1E1E22] px-4 py-3.5">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-[#98989F]">
              Riwayat Database
            </div>
            <button
              onClick={() => void refreshHistory()}
              title="Muat ulang riwayat"
              className="grid h-[30px] w-[30px] place-items-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.05] active:scale-90"
            >
              <RefreshIcon className={`h-[16px] w-[16px] ${busyHistory ? "spinner" : ""}`} />
            </button>
          </div>

          {historyErr ? (
            <div className="rounded-[14px] bg-[#FF3B30]/[0.08] px-3 py-2.5 text-[12px] leading-[1.4] text-[#FF6961]">
              {historyErr}
            </div>
          ) : history == null ? (
            <div className="mono py-3 text-center text-[11.5px] text-[#8E8E93]">memuat…</div>
          ) : history.length === 0 ? (
            <div className="py-3 text-center text-[12.5px] text-[#8E8E93]">
              Belum ada checkpoint tersimpan di database.
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {history.map((r) => (
                <li key={r.id} className="anim-line flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <div className="mono text-[12.5px] font-medium tabular-nums text-[#E8E8ED]">
                      epoch {r.epoch}
                      <span className="ml-2 rounded-full bg-[#34C759]/[0.14] px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#7DE08A]">
                        {r.kind}
                      </span>
                    </div>
                    <div className="mono text-[10.5px] tabular-nums text-[#8E8E93]">
                      loss {r.loss.toFixed(3)}
                      {r.val_loss != null ? ` · val ${r.val_loss.toFixed(3)}` : ""} ·{" "}
                      {fmtDateID(r.created_at)}
                    </div>
                  </div>
                  <span className="mono flex-none text-[10.5px] tabular-nums text-[#8E8E93]">
                    {fmtInt(r.step)} step
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="px-1 pb-1 text-[11px] leading-[1.5] text-[#8E8E93]">
          VoidAlpha melatih dirinya di server Supabase 24/7 — biar web ditutup atau pindah device,
          training tetap berjalan. Chat memakai checkpoint terakhir yang tersimpan.
        </p>
      </div>
      {node}
    </div>
  );
}
