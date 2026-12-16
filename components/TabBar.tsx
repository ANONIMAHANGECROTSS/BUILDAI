"use client";

// Tab bar bawah gaya iOS (tema gray gelap): frosted glass, pill indikator.

import { ChatIcon, SaveIcon, TerminalIcon } from "./icons";

export type TabKey = "terminal" | "chat" | "save";

const TABS: { key: TabKey; label: string; Icon: typeof TerminalIcon }[] = [
  { key: "terminal", label: "TERMINAL", Icon: TerminalIcon },
  { key: "chat", label: "CHAT", Icon: ChatIcon },
  { key: "save", label: "SAVE", Icon: SaveIcon },
];

export function TabBar({
  tab,
  onChange,
  training,
}: {
  tab: TabKey;
  onChange: (t: TabKey) => void;
  training: boolean;
}) {
  const idx = TABS.findIndex((t) => t.key === tab);

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 pb-[max(env(safe-area-inset-bottom),14px)] px-4"
    >
      <div className="mx-auto max-w-[640px]">
        <div className="relative grid grid-cols-3 h-[62px] rounded-[26px] bg-[#1E1E22]/78 backdrop-blur-2xl border border-white/[0.08] shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
          {/* pill indikator */}
          <div
            aria-hidden
            className="absolute top-[5px] bottom-[5px] left-0 w-1/3 rounded-[19px] bg-[#2E2E34] transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ transform: `translateX(${idx * 100}%)` }}
          />
          {TABS.map(({ key, label, Icon }) => {
            const active = key === tab;
            return (
              <button
                key={key}
                onClick={() => onChange(key)}
                aria-current={active ? "page" : undefined}
                className="relative z-10 flex flex-col items-center justify-center gap-[3px] transition-transform duration-150 ease-out active:scale-[0.9]"
              >
                <span className="relative">
                  <Icon
                    className={`h-[22px] w-[22px] transition-colors duration-300 ${
                      active ? "text-[#F2F2F7]" : "text-[#7C7C84]"
                    }`}
                  />
                  {key === "terminal" && training ? (
                    <span
                      className="absolute -top-[2px] -right-[3px] h-[7px] w-[7px] rounded-full bg-[#30D158] pulse-dot"
                      aria-label="training aktif"
                    />
                  ) : null}
                </span>
                <span
                  className={`text-[9.5px] font-semibold tracking-[0.14em] transition-colors duration-300 ${
                    active ? "text-[#F2F2F7]" : "text-[#7C7C84]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
