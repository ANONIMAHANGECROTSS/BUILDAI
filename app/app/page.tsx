"use client";

// Shell utama BUILDAI (tema gray gelap): header + 3 view + navbar bawah.
// Dilindungi sesi JWT. Layout mengisi seluruh layar (responsive, tidak
// terpotong) — max-width longgar, konten mengikuti lebar device.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { verifySessionToken, type SessionPayload } from "@/lib/jwt";
import { TOKEN_KEY } from "@/lib/config";
import { TrainingProvider, useTraining } from "@/components/TrainingProvider";
import { TabBar, type TabKey } from "@/components/TabBar";
import { TerminalView } from "@/components/views/TerminalView";
import { ChatView } from "@/components/views/ChatView";
import { SaveView } from "@/components/views/SaveView";
import { LogoMark, LogoutIcon } from "@/components/icons";
import { Spinner } from "@/components/ui";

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
    <div className="flex min-h-dvh flex-col bg-[#101014]">
      {/* header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#101014]/88 backdrop-blur-xl">
        <div className="mx-auto flex h-[58px] w-full max-w-[640px] items-center justify-between px-4 sm:px-5">
          <div className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <div className="leading-none">
              <div className="text-[14px] font-bold tracking-[0.02em] text-[#F2F2F7]">BUILDAI</div>
              <div className="mt-[4px] flex items-center gap-[5px]">
                <span
                  className={`h-[6px] w-[6px] rounded-full ${
                    running ? "bg-[#30D158] pulse-dot" : "bg-[#5A5A60]"
                  }`}
                />
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#8E8E93]">
                  VoidAlpha {running ? "training" : "jeda"}
                </span>
                {stats ? (
                  <span className="mono text-[9.5px] tabular-nums text-[#7C7C84]">
                    · ep {stats.epoch}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full bg-[#1E1E22] border border-white/[0.08] py-[5px] pl-[6px] pr-3">
              <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#E6E6EC] text-[11px] font-bold text-[#101014]">
                {initial}
              </span>
              <span className="text-[12px] font-medium text-[#F2F2F7]">{session.username}</span>
            </div>
            <button
              onClick={logout}
              title="Keluar"
              aria-label="Keluar"
              className="grid h-[36px] w-[36px] place-items-center rounded-full bg-[#1E1E22] border border-white/[0.08] text-[#8E8E93] transition-all duration-150 active:scale-90 hover:text-[#F2F2F7]"
            >
              <LogoutIcon className="h-[17px] w-[17px]" />
            </button>
          </div>
        </div>
      </header>

      {/* konten — mengisi layar, tidak terpotong */}
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 pt-4 pb-[120px] sm:px-5">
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
      <div className="flex min-h-dvh items-center justify-center bg-[#101014]">
        <div className="flex items-center gap-3 text-[#8E8E93]">
          <Spinner />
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
