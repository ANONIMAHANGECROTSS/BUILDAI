"use client";

// LOGIN (tema gray gelap) — autentikasi ke Supabase (RPC fn_login), sesi JWT
// HS256 disimpan di localStorage supaya "ingat" 7 hari.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { rpcLogin, SupabaseNotReadyError } from "@/lib/supabase";
import { createSessionToken, hashPassword, verifySessionToken } from "@/lib/jwt";
import { TOKEN_KEY } from "@/lib/config";
import { LogoMark, LockIcon, UserIcon, EyeIcon, EyeOffIcon, AlertIcon } from "@/components/icons";
import { Spinner } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const errRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const t = localStorage.getItem(TOKEN_KEY);
      if (t) {
        const payload = await verifySessionToken(t);
        if (payload && alive) {
          router.replace("/app");
          return;
        }
        localStorage.removeItem(TOKEN_KEY);
      }
      if (alive) setChecking(false);
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  useEffect(() => {
    if (error) {
      const el = errRef.current;
      el?.classList.remove("anim-shake");
      // restart animasi
      requestAnimationFrame(() => el?.classList.add("anim-shake"));
    }
  }, [error]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    const u = username.trim();
    const p = password;
    if (!u || !p) {
      setError("Username dan password wajib diisi.");
      return;
    }

    setBusy(true);
    try {
      const hash = await hashPassword(p);
      const user = await rpcLogin(u, hash);
      if (!user) {
        setError("Username atau password salah.");
        return;
      }
      const token = await createSessionToken({
        id: user.id,
        username: user.username,
        role: user.role ?? "developer",
      });
      localStorage.setItem(TOKEN_KEY, token);
      router.push("/app");
    } catch (err) {
      if (err instanceof SupabaseNotReadyError) {
        setError(
          "Database belum siap. Jalankan dulu script SQL terbaru (v2) di Supabase SQL Editor."
        );
      } else {
        setError((err as Error).message || "Gagal terhubung ke Supabase.");
      }
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#101014] px-5 py-10">
      <div className="anim-pop w-full max-w-[400px]">
        {/* identitas */}
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            <LogoMark size={44} />
            <div>
              <h1 className="text-[26px] font-bold leading-[1.1] tracking-[-0.02em] text-[#F2F2F7]">
                BUILDAI
              </h1>
              <div className="mt-[3px] text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8E8E93]">
                VoidAlpha
              </div>
            </div>
          </div>
          <p className="mt-3 text-[13px] leading-[1.5] text-[#8E8E93]">
            Latih model AI di server Supabase — training 24/7, bukan simulasi.
          </p>
        </div>

        {/* kartu login */}
        <form
          onSubmit={submit}
          className="mt-7 rounded-[28px] bg-[#1E1E22] p-7 shadow-[0_22px_60px_rgba(0,0,0,0.45)] border border-white/[0.08]"
        >
          <div className="text-[16px] font-semibold text-[#F2F2F7]">Masuk</div>
          <div className="mt-1 text-[12.5px] text-[#8E8E93]">Gunakan akun developer kamu.</div>

          <label className="mt-5 block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8E8E93]">
              Username
            </span>
            <span className="relative block">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#6E6E76]" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username"
                placeholder="username"
                className="h-[46px] w-full rounded-[14px] border border-white/[0.09] bg-[#141416] pl-[42px] pr-4 text-[14.5px] text-[#F2F2F7] outline-none transition-all placeholder:text-[#6E6E76] focus:border-white/30"
              />
            </span>
          </label>

          <label className="mt-3.5 block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8E8E93]">
              Password
            </span>
            <span className="relative block">
              <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#6E6E76]" />
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="password"
                className="h-[46px] w-full rounded-[14px] border border-white/[0.09] bg-[#141416] pl-[42px] pr-[46px] text-[14.5px] text-[#F2F2F7] outline-none transition-all placeholder:text-[#6E6E76] focus:border-white/30"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Sembunyikan password" : "Lihat password"}
                className="absolute right-3 top-1/2 grid h-[24px] w-[24px] -translate-y-1/2 place-items-center text-[#6E6E76] transition-colors active:scale-90"
              >
                {showPw ? <EyeOffIcon className="h-[17px] w-[17px]" /> : <EyeIcon className="h-[17px] w-[17px]" />}
              </button>
            </span>
          </label>

          {error ? (
            <div
              ref={errRef}
              className="mt-4 flex items-start gap-2 rounded-[14px] bg-[#FF3B30]/[0.1] px-3.5 py-2.5 text-[12.5px] leading-[1.45] text-[#FF6961]"
            >
              <AlertIcon className="mt-[1px] h-[15px] w-[15px] flex-none" />
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 flex h-[48px] w-full items-center justify-center gap-2 rounded-[15px] bg-[#E6E6EC] text-[14px] font-semibold text-[#101014] shadow-[0_10px_26px_rgba(0,0,0,0.35)] transition-transform duration-150 ease-out active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? <Spinner className="border-black/20 !border-t-black/70" /> : null}
            {busy ? "Memverifikasi…" : "Masuk"}
          </button>
        </form>

        <p className="mono mt-5 text-center text-[10.5px] leading-[1.6] text-[#6E6E76]">
          sesi JWT HS256 · diingat 7 hari · training engine di server Supabase
        </p>
      </div>
    </div>
  );
}
