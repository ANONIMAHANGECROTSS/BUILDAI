"use client";

// Klien Supabase + helper database (login RPC, checkpoint).

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config";import type { Snapshot } from "./engine";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export class SupabaseNotReadyError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "SupabaseNotReadyError";
  }
}

function notReady(err: { message?: string; code?: string; details?: string }, what: string) {
  return new SupabaseNotReadyError(
    `${what} belum ada di Supabase — jalankan dulu script SQL yang diberikan. (${err.message ?? "unknown"})`
  );
}

function isMissing(err: { message?: string; code?: string; details?: string }): boolean {
  const hay = `${err.message ?? ""} ${err.details ?? ""} ${err.code ?? ""}`;
  return /PGRST202|Could not find|schema cache|does not exist|fn_login|model_checkpoints|app_users/i.test(hay);
}

export interface AppUserRow {
  id: string;
  username: string;
  role: string;
  created_at: string;
}

export interface CheckpointRow {
  id: string;
  model: string;
  kind: string;
  epoch: number;
  step: number;
  loss: number;
  val_loss: number | null;
  vocab: string;
  weights: Snapshot;
  created_at: string;
}

export interface CheckpointHistoryRow {
  id: string;
  model: string;
  kind: string;
  epoch: number;
  step: number;
  loss: number;
  val_loss: number | null;
  created_at: string;
}

export async function rpcLogin(
  username: string,
  passwordHash: string
): Promise<AppUserRow | null> {
  const { data, error } = await supabase.rpc("fn_login", {
    p_username: username,
    p_hash: passwordHash,
  });
  if (error) {
    if (isMissing(error)) throw notReady(error, "fn_login");
    throw new Error(error.message ?? "Supabase error");
  }
  if (!data) return null;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return row as AppUserRow;
}

export async function insertCheckpoint(payload: {
  model: string;
  kind: "total";
  epoch: number;
  step: number;
  loss: number;
  val_loss: number | null;
  vocab: string;
  weights: Snapshot;
}): Promise<void> {
  const { error } = await supabase.from("model_checkpoints").insert(payload);
  if (error) {
    if (isMissing(error)) throw notReady(error, "Tabel model_checkpoints");
    throw new Error(error.message ?? "Supabase error");
  }
}

export async function latestCheckpoint(): Promise<CheckpointRow | null> {
  const { data, error } = await supabase
    .from("model_checkpoints")
    .select("id,model,kind,epoch,step,loss,val_loss,vocab,weights,created_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (isMissing(error)) throw notReady(error, "Tabel model_checkpoints");
    throw new Error(error.message ?? "Supabase error");
  }
  return (data as CheckpointRow) ?? null;
}

export async function checkpointHistory(): Promise<CheckpointHistoryRow[]> {
  const { data, error } = await supabase
    .from("model_checkpoints")
    .select("id,model,kind,epoch,step,loss,val_loss,created_at")
    .order("created_at", { ascending: false })
    .limit(6);
  if (error) {
    if (isMissing(error)) throw notReady(error, "Tabel model_checkpoints");
    throw new Error(error.message ?? "Supabase error");
  }
  return (data as CheckpointRow[]) ?? [];
}

// ---------------------------------------------------------------------------
// RPC ENGINE TRAINING SERVER-SIDE (v2) — training berjalan di Supabase,
// browser hanya membaca status & mengirim perintah.
// ---------------------------------------------------------------------------

export interface TrainStatus {
  running: boolean;
  epoch: number;
  step: number;
  loss: number | null;
  val: number | null;
  lr: number;
  ex_per_sec: number;
  active_ms: number;
  progress: number;
  params: number | null;
  vocab_size: number | null;
  train_n: number | null;
  val_n: number | null;
  corpus_chars: number | null;
  updated_at: string;
}

export interface TrainLogEntry {
  id: number;
  at_ms: number;
  text: string;
}

export interface TrainSnapshot {
  weights: Snapshot | null;
  epoch: number;
  step: number;
  loss: number | null;
  val_loss: number | null;
  vocab: string;
  created_at: string;
}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args ?? {});
  if (error) {
    if (isMissing(error)) throw notReady(error, `RPC ${name}`);
    throw new Error(error.message ?? "Supabase error");
  }
  return data as T;
}

export function trainStatus(): Promise<TrainStatus> {
  return rpc<TrainStatus>("fn_train_status");
}

export function trainLogs(afterId: number): Promise<TrainLogEntry[]> {
  return rpc<TrainLogEntry[]>("fn_train_logs", { p_after: afterId });
}

export function trainToggle(run: boolean): Promise<{ ok: boolean; running: boolean }> {
  return rpc<{ ok: boolean; running: boolean }>("fn_train_toggle", { p_run: run });
}

export function trainReset(): Promise<{ ok: boolean }> {
  return rpc<{ ok: boolean }>("fn_train_reset");
}

export function trainSnapshot(): Promise<TrainSnapshot> {
  return rpc<TrainSnapshot>("fn_train_snapshot");
}

// Nendang edge function train-tick langsung (feedback instan saat toggle ON;
// cron pg_cron tetap menjalankan tick tiap 10 dtk walau browser ditutup).
// Bearer = publishable key (edge function dideploy dengan Verify JWT aktif).
export async function engineKick(): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/train-tick`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
  } catch {
    // koneksi gagal — cron server tetap jalan; abaikan
  }
}
