import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BUILDAI — VoidAlpha",
  description:
    "BUILDAI: latih model VoidAlpha langsung dari browser. Training neural net real, checkpoint ke Supabase.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
