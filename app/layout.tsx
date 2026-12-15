import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Welcome home · 아시안허브",
  description: "언어와 사람을 잇는 아시안허브의 온라인 배움터",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
