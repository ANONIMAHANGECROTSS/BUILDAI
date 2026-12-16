"use client";

// CHAT v2 (tema gray gelap) — inference VoidAlpha: forward pass neural net
// asli di browser memakai bobot hasil training SERVER. Syaratnya: sudah ada
// checkpoint (save total / save sementara / snapshot server).

import { useEffect, useRef, useState } from "react";
import { latestCheckpoint, trainSnapshot, SupabaseNotReadyError, type TrainSnapshot } from "@/lib/supabase";
import { generateReply } from "@/lib/inference";
import { TEMP_CHECKPOINT_KEY } from "@/lib/config";
import type { Snapshot } from "@/lib/engine";
import { useToast } from "../ui";
import { AlertIcon, ChatIcon, RefreshIcon, SendIcon } from "../icons";
import { fmtDateID } from "@/lib/format";
import type { TabKey } from "../TabBar";

interface Msg {
  role: "user" | "ai";
  text: string;
  pending?: boolean;
}

interface ResolvedCkpt {
  weights: Snapshot;
  source: string; // "server" | "database" | "browser"
  epoch: number;
  loss: number | null;
  at: string;
}

export function ChatView({
  active,
  onGoToTab,
}: {
  active: boolean;
  onGoToTab: (t: TabKey) => void;
}) {
  const { show, node } = useToast();
  const [ckpt, setCkpt] = useState<ResolvedCkpt | null>(null);
  const [gate, setGate] = useState<"checking" | "locked" | "ready">("checking");
  const [reloadErr, setReloadErr] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [generating, setGenerating] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const lastResolve = useRef(0);

  const resolve = async (silent = false) => {
    if (!silent) setReloading(true);
    try {
      // 1) bobot terkini langsung dari engine server
      try {
        const srv = await trainSnapshot();
        if (srv && srv.weights) {
          setCkpt({
            weights: srv.weights,
            source: "server",
            epoch: srv.epoch,
            loss: srv.loss,
            at: srv.created_at,
          });
          setGate("ready");
          setReloadErr(null);
          lastResolve.current = Date.now();
          return;
        }
      } catch (e) {
        if (!(e instanceof SupabaseNotReadyError)) throw e;
        setReloadErr("Engine server belum terpasang — coba checkpoint browser.");
      }
      // 2) checkpoint database (save total)
      try {
        const db = await latestCheckpoint();
        if (db && db.weights) {
          setCkpt({
            weights: db.weights,
            source: "database",
            epoch: db.epoch,
            loss: db.loss,
            at: db.created_at,
          });
          setGate("ready");
          setReloadErr(null);
          lastResolve.current = Date.now();
          return;
        }
      } catch (e) {
        if (!(e instanceof SupabaseNotReadyError)) throw e;
      }
      // 3) localStorage (save sementara)
      const raw = localStorage.getItem(TEMP_CHECKPOINT_KEY);
      if (raw) {
        const o = JSON.parse(raw) as { weights: Snapshot; epoch: number; loss: number | null; created_at: string };
        if (o.weights) {
          setCkpt({
            weights: o.weights,
            source: "browser",
            epoch: o.epoch,
            loss: o.loss,
            at: o.created_at,
          });
          setGate("ready");
          lastResolve.current = Date.now();
          return;
        }
      }
      setGate("locked");
    } catch (e) {
      setGate("locked");
      if (!silent) show((e as Error).message, "err");
    } finally {
      if (!silent) setReloading(false);
    }
  };

  useEffect(() => {
    void resolve(true);
  }, []);

  useEffect(() => {
    if (active && Date.now() - lastResolve.current > 20000) {
      void resolve(true);
    }
  }, [active]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, generating]);

  const send = () => {
    const text = input.trim();
    if (!text || generating || gate !== "ready" || !ckpt) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setGenerating(true);

    // sampling forward-pass neural net asli (cepat); jeda micro untuk UX
    setTimeout(() => {
      let reply: string;
      try {
        reply = generateReply(ckpt.weights, text, 0.8, 140);
      } catch {
        reply = "";
      }
      if (!reply) {
        reply = "(VoidAlpha belum cukup terlatih untuk input ini — biarkan training berjalan lebih lama di server, lalu coba ulang.)";
      }
      // animasi ketik karakter demi karakter
      setMessages((m) => [...m, { role: "ai", text: "", pending: true }]);
      let i = 0;
      const timer = setInterval(() => {
        i += Math.random() < 0.35 ? 2 : 1;
        const done = i >= reply.length;
        setMessages((m) => {
          const n = [...m];
          n[n.length - 1] = { role: "ai", text: reply.slice(0, i), pending: !done };
          return n;
        });
        if (done) {
          clearInterval(timer);
          setGenerating(false);
        }
      }, 24);
    }, 420);
  };

  return (
    <div className={active ? "anim-view" : "hidden"}>
      <div className="flex h-[calc(100dvh-238px)] flex-col">
        {/* banner checkpoint */}
        <div className="mb-2 flex items-center justify-between rounded-[18px] bg-[#1E1E22] border border-white/[0.08] px-3.5 py-2.5">
          {gate === "checking" ? (
            <span className="mono text-[11.5px] text-[#8E8E93]">memeriksa bobot server…</span>
          ) : gate === "ready" && ckpt ? (
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] font-semibold text-[#F2F2F7]">VoidAlpha</span>
                <span className="rounded-full bg-[#30D158]/[0.14] px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#7DE08A]">
                  {ckpt.source === "server" ? "bobot server" : ckpt.source === "database" ? "checkpoint db" : "checkpoint browser"}
                </span>
              </div>
              <div className="mono mt-[2px] text-[10.5px] tabular-nums text-[#8E8E93]">
                epoch {ckpt.epoch} · loss {ckpt.loss != null ? ckpt.loss.toFixed(3) : "—"} ·{" "}
                {fmtDateID(ckpt.at)}
              </div>
            </div>
          ) : (
            <span className="text-[12.5px] font-semibold text-[#FF6961]">Belum ada bobot</span>
          )}
          <button
            onClick={() => void resolve()}
            disabled={reloading}
            title="Muat ulang bobot terbaru dari server"
            className="grid h-[32px] w-[32px] flex-none place-items-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.05] active:scale-90"
          >
            <RefreshIcon className={`h-[16px] w-[16px] ${reloading ? "spinner" : ""}`} />
          </button>
        </div>

        {reloadErr && gate === "ready" ? (
          <div className="mb-2 flex items-start gap-2 rounded-[14px] bg-[#FF3B30]/[0.08] px-3 py-2 text-[11.5px] leading-[1.4] text-[#FF6961]">
            <AlertIcon className="mt-[1px] h-[14px] w-[14px] flex-none" />
            {reloadErr}
          </div>
        ) : null}

        {/* area chat */}
        {gate === "locked" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-[22px] bg-[#1E1E22] border border-white/[0.08] px-8 py-10 text-center anim-pop">
            <span className="grid h-[64px] w-[64px] place-items-center rounded-[22px] bg-white/[0.05] text-[#8E8E93]">
              <ChatIcon className="h-[34px] w-[34px]" />
            </span>
            <div>
              <div className="text-[15px] font-semibold text-[#F2F2F7]">Belum ada model untuk diajak chat</div>
              <p className="mt-1.5 text-[12.5px] leading-[1.5] text-[#8E8E93]">
                Aktifkan latihan di tab TERMINAL supaya server mulai melatih bobot, lalu kembali ke sini.
              </p>
            </div>
            <button
              onClick={() => onGoToTab("terminal")}
              className="h-[40px] rounded-[14px] bg-[#E6E6EC] px-6 text-[13px] font-semibold text-[#101014] transition-transform duration-150 active:scale-[0.97]"
            >
              Buka tab TERMINAL
            </button>
          </div>
        ) : (
          <>
            <div
              ref={listRef}
              className="thin-scroll flex-1 space-y-2.5 overflow-y-auto pt-1 pb-1"
            >
              {messages.length === 0 ? (
                <div className="mx-auto max-w-[300px] pt-4 text-center">
                  <div className="text-[13px] font-semibold text-[#F2F2F7]">VoidAlpha siap diuji</div>
                  <p className="mt-1 text-[11.5px] leading-[1.5] text-[#8E8E93]">
                    Jawaban diambil langsung dari sampling neural net. Makin lama server melatih model,
                    makin koheren jawabannya.
                  </p>
                </div>
              ) : (
                messages.map((m, i) => (
                  <div
                    key={i}
                    className={`anim-line flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[78%] whitespace-pre-wrap px-3.5 py-2.5 text-[13.5px] leading-[1.5] ${
                        m.role === "user"
                          ? "rounded-[19px] rounded-br-[7px] bg-[#E6E6EC] text-[#101014]"
                          : "rounded-[19px] rounded-bl-[7px] bg-[#1E1E22] border border-white/[0.08] text-[#F2F2F7]"
                      }`}
                    >
                      {m.text}
                      {m.pending ? (
                        <span className="ml-[1px] inline-block h-[13px] w-[7px] translate-y-[1px] rounded-[1px] bg-[#8E8E93]" />
                      ) : null}
                    </div>
                  </div>
                ))
              )}
              {generating ? (
                <div className="anim-line flex justify-start">
                  <div className="flex items-center gap-[5px] rounded-[19px] rounded-bl-[7px] bg-[#1E1E22] border border-white/[0.08] px-4 py-3.5">
                    {[0, 1, 2].map((d) => (
                      <span
                        key={d}
                        className="typing-dot h-[6px] w-[6px] rounded-full bg-[#8E8E93]"
                        style={{ animationDelay: `${d * 0.18}s` }}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* input */}
            <div className="mt-2 flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={gate === "ready" ? "Tanya VoidAlpha…" : ""}
                disabled={gate !== "ready" || generating}
                maxLength={200}
                className="h-[46px] flex-1 rounded-full border border-white/[0.09] bg-[#1E1E22] px-5 text-[13.5px] text-[#F2F2F7] outline-none transition-colors placeholder:text-[#6E6E76] focus:border-white/30 disabled:opacity-60"
              />
              <button
                onClick={send}
                disabled={!input.trim() || generating || gate !== "ready"}
                aria-label="Kirim"
                className="grid h-[46px] w-[46px] flex-none place-items-center rounded-full bg-[#E6E6EC] text-[#101014] shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-all duration-150 ease-out active:scale-[0.92] disabled:opacity-40"
              >
                <SendIcon className="h-[21px] w-[21px]" />
              </button>
            </div>
          </>
        )}
      </div>
      {node}
    </div>
  );
}
