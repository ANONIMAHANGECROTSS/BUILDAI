"use client";

// Komponen kecil gaya iOS (tema gray gelap): switch, chip statistik, toast.

import { useEffect, useState } from "react";
import { AlertIcon, CheckIcon } from "./icons";

export function IOSSwitch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] flex-none rounded-full transition-colors duration-300 ${
        on ? "bg-[#30D158]" : "bg-[#3A3A40]"
      }`}
    >
      <span
        className={`absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.4)] transition-transform duration-[300ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
          on ? "translate-x-[20px]" : ""
        }`}
      />
    </button>
  );
}

export function StatChip({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-[18px] bg-[#1E1E22] px-3.5 py-2.5">
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#8E8E93]">
        {label}
      </div>
      <div className="mono mt-0.5 text-[16px] font-semibold tabular-nums leading-[1.15] text-[#F2F2F7]">
        {value}
      </div>
      {sub ? (
        <div className="mono mt-[1px] text-[10px] tabular-nums text-[#8E8E93]">{sub}</div>
      ) : null}
    </div>
  );
}

export function useToast() {
  const [toast, setToast] = useState<{ msg: string; kind: "ok" | "err" } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);
  const show = (msg: string, kind: "ok" | "err" = "ok") => setToast({ msg, kind });
  const node = toast ? (
    <div
      role="status"
      className={`anim-pop fixed inset-x-0 bottom-[104px] z-50 flex justify-center px-6`}
    >
      <div
        className={`flex max-w-[380px] items-center gap-2 rounded-full px-4 py-2.5 text-[12.5px] font-medium shadow-[0_10px_32px_rgba(0,0,0,0.5)] ${
          toast.kind === "ok" ? "bg-[#E6E6EC] text-[#101014]" : "bg-[#FF3B30] text-white"
        }`}
      >
        {toast.kind === "ok" ? (
          <CheckIcon className="h-[15px] w-[15px] flex-none" />
        ) : (
          <AlertIcon className="h-[15px] w-[15px] flex-none" />
        )}
        <span className="truncate">{toast.msg}</span>
      </div>
    </div>
  ) : null;
  return { show, node };
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`spinner inline-block h-[16px] w-[16px] rounded-full border-[2.5px] border-white/25 border-t-white ${className}`}
    />
  );
}
