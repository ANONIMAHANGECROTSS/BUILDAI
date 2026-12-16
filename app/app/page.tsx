"use client";

// Shell utama BUILDAI: header + 3 view (terminal / chat / save) + navbar bawah.
// Dilindungi sesi JWT — kembali ke login kalau token tidak valid.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { verifySessionToken, type SessionPayload } from "@/lib/jwt";
import { TOKEN_KEY } from "@/lib/config";
import { TrainingProvider } from "@/components/TrainingProvider";
import { TabBar, type TabKey } from "@/components/TabBar";
import { TerminalView } from "@/components/views/TerminalView";
import { ChatView } from "@/components/views/ChatView";
import { SaveView } from "@/components/views/SaveView";
import { LogoMark, LogoutIcon } from "@/components/icons";
import { Spinner } from "@/components/ui";
import { useTraining } from "@/components/TrainingProvider";

function Shell({ session }: { session: SessionPayload }) {
  const [tab, setTab] = useState<TabKey>("terminal");
  const router = useRouter();
  const { running, stats } = useTraining();

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    router.replace("/");
  };

  const initial = session.username.slice(0, 1).toUpperCase();

  return (
    <div className="min-h-dvh bg-[#F2F2F7]">
      {/* header */}
      <header className="sticky top-0 z-30 border-b border-black/[0.045] bg-[#F2F2F7]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[58px] max-w-[430px] items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <div className="leading-none">
              <div className="text-[14px] font-bold tracking-[0.02em]">BUILDAI</div>
              <div className="mt-[4px] flex items-center gap-[5px]">
                <span
                  className={`h-[6px] w-[6px] rounded-full ${
                    running ? "bg-[#34C759] pulse-dot" : "bg-[#C7C7CC]"
                  }`}
                />
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#8E8E93]">
                  VoidAlpha {running ? "training" : "jeda"}
                </span>
                {stats ? (
                  <span className="mono text-[9.5px] tabular-nums text-[#A6A6AC]">
                    · ep {stats.epoch}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full bg-white hairline py-[5px] pl-[6px] pr-3">
              <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#1C1C1E] text-[11px] font-bold text-white">
                {initial}
              </span>
              <span className="text-[12px] font-medium">{session.username}</span>
            </div>
            <button
              onClick={logout}
              title="Keluar"
              aria-label="Keluar"
              className="grid h-[36px] w-[36px] place-items-center rounded-full bg-white hairline text-[#8E8E93] transition-all duration-150 active:scale-90 hover:text-[#1C1C1E]"
            >
              <LogoutIcon className="h-[17px] w-[17px]" />
            </button>
          </div>
        </div>
      </header>

      {/* konten */}
      <main className="mx-auto max-w-[430px] px-4 pt-4 pb-[120px]">
        <TerminalView active={tab === "terminal"} />
        <ChatView active={tab === "chat"} onGoToTab={setTab} />
        <SaveView active={tab === "save"} />
      </main>

      {/* navbar bawah */}
      <TabBar tab={tab} onChange={setTab} training={running} />
    </div>
  );
}

export default function AppPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionPayload | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const t = localStorage.getItem(TOKEN_KEY);
      if (t) {
        const payload = await verifySessionToken(t);
        if (payload && alive) {
          setSession(payload);
          return;
        }
        localStorage.removeItem(TOKEN_KEY);
      }
      if (alive) router.replace("/");
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F2F2F7]">
        <div className="flex items-center gap-3 text-[#8E8E93]">
          <Spinner className="border-black/15 !border-t-black/60" />
          <span className="text-[13px]">memeriksa sesi…</span>
        </div>
      </div>
    );
  }

  return (
    <TrainingProvider>
      <Shell session={session} />
    </TrainingProvider>
  );
}
