import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { BRAND_NAME } from "@/lib/brand";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND_NAME} — Anonymous Q&A, Polls, Party Games & Movie Rankings`,
  description:
    "Share one link on your Instagram story for anonymous Q&A, live movie polls & battles, viral party games, and shareable tier rankings. Free, 18+.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#7c3aed",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="flex flex-col antialiased">{children}</body>
    </html>
  );
}
