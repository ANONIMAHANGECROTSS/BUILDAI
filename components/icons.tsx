"use client";

// Ikon SVG gaya SF Symbols (iOS): stroke tipis, ujung membulat.

import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function base(props: P): P {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    ...props,
  };
}

export function TerminalIcon(props: P) {
  return (
    <svg {...base(props)}>
      <rect x="2.8" y="4.6" width="18.4" height="14.8" rx="3.2" />
      <path d="M7 9.6l3.4 3.4L7 16.4" />
      <path d="M13.6 16.4h3.4" />
    </svg>
  );
}

export function ChatIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M21 11.4c0 4-4 7.3-9 7.3-1.1 0-2.2-.15-3.2-.44L3.6 20l1.2-3.6C3.6 15.1 3 13.3 3 11.4 3 7.4 7 4.1 12 4.1s9 3.3 9 7.3z" />
      <path d="M8 11.5h8" opacity="0.55" />
      <path d="M8 14h4.6" opacity="0.55" />
    </svg>
  );
}

export function SaveIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.6v9.4" />
      <path d="M7.9 9.3l4.1 4.1 4.1-4.1" />
      <path d="M4.6 15.6v1.9a3 3 0 0 0 3 3h8.8a3 3 0 0 0 3-3v-1.9" />
    </svg>
  );
}

export function PowerIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M12 2.9v7.4" />
      <path d="M7.1 6.4a7.2 7.2 0 1 0 9.8 0" />
    </svg>
  );
}

export function ResetIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M20 12a8 8 0 1 1-2.4-5.7" />
      <path d="M20 4.2v4h-4" />
    </svg>
  );
}

export function UserIcon(props: P) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.4 19.4c.7-3.1 3.4-5.1 6.6-5.1s5.9 2 6.6 5.1" />
    </svg>
  );
}

export function LockIcon(props: P) {
  return (
    <svg {...base(props)}>
      <rect x="5.1" y="10.4" width="13.8" height="9.2" rx="2.6" />
      <path d="M8.2 10.4V8a3.8 3.8 0 0 1 7.6 0v2.4" />
      <circle cx="12" cy="15" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function EyeIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M2.8 12S6 5.9 12 5.9 21.2 12 21.2 12 18 18.1 12 18.1 2.8 12 2.8 12z" />
      <circle cx="12" cy="12" r="2.9" />
    </svg>
  );
}

export function EyeOffIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M4.2 13.6c1.2 2.5 4 4.5 7.8 4.5 6 0 9.2-6.1 9.2-6.1s-.9-1.8-2.6-3.3" />
      <path d="M9.6 6.3c.8-.2 1.6-.4 2.4-.4 6 0 9.2 6.1 9.2 6.1" opacity="0.4" />
      <path d="M9.9 9.7a3 3 0 0 0 4.2 4.2" />
      <path d="M3.6 3.2l16.8 17.1" />
    </svg>
  );
}

export function SendIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M12 5v11.4" />
      <path d="M7.6 12.1l4.4 4.4 4.4-4.4" />
    </svg>
  );
}

export function DatabaseIcon(props: P) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="7.2" width="18" height="9.6" rx="2.6" />
      <path d="M6.4 14.1h11.2" opacity="0.5" />
      <circle cx="7" cy="10.2" r="0.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PhoneIcon(props: P) {
  return (
    <svg {...base(props)}>
      <rect x="8" y="3.6" width="8" height="16.8" rx="2.3" />
      <path d="M10.8 17.9h2.4" />
    </svg>
  );
}

export function CheckIcon(props: P) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="m8.4 12.3 2.7 2.7 4.6-5" />
    </svg>
  );
}

export function AlertIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M10.3 4.8 3.6 16.3A1.7 1.7 0 0 0 5.1 19h13.8a1.7 1.7 0 0 0 1.5-2.7L13.7 4.8a2 2 0 0 0-3.4 0z" />
      <path d="M12 9.6v4" />
      <circle cx="12" cy="16.4" r="0.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function LogoutIcon(props: P) {
  return (
    <svg {...base(props)}>
      <rect x="3.8" y="3.8" width="10.2" height="16.4" rx="2.6" />
      <path d="M14.8 12h5.6" />
      <path d="M17.9 9.4l2.6 2.6-2.6 2.6" />
    </svg>
  );
}

export function RefreshIcon(props: P) {
  return (
    <svg {...base(props)}>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4.2v4h4" />
    </svg>
  );
}

export function ClockIcon(props: P) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.6V12l3.2 2" />
    </svg>
  );
}

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <rect width="28" height="28" rx="7" fill="#1C1C1E" />
      <rect x="8" y="8.6" width="12" height="2.7" rx="1.35" fill="#FFFFFF" />
      <rect x="8" y="12.6" width="12" height="2.7" rx="1.35" fill="#FFFFFF" opacity="0.82" />
      <rect x="8" y="16.6" width="12" height="2.7" rx="1.35" fill="#FFFFFF" opacity="0.62" />
    </svg>
  );
}
