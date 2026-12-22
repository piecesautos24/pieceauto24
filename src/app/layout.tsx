import type { Metadata, Viewport } from "next";
import { Inter, Cairo, Archivo } from "next/font/google";
import "./globals.css";
import { getI18n, getTheme } from "@/lib/i18n/server";
import { I18nProvider } from "@/lib/i18n/client";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Archivo({ subsets: ["latin"], variable: "--font-display-face", display: "swap", weight: ["700", "800", "900"] });
const arabic = Cairo({ subsets: ["arabic", "latin"], variable: "--font-arabic", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getI18n();
  return {
    title: { default: d.meta.title, template: "%s · PieceAuto24" },
    description: d.meta.description,
    icons: { icon: "/favicon.svg" },
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
    // Test site: hidden from search engines unless ALLOW_INDEXING=true (set it at the real launch).
    robots: process.env.ALLOW_INDEXING === "true" ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f10" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ locale, d, dir }, theme] = await Promise.all([getI18n(), getTheme()]);
  // The admin vocabulary is only sent to the browser inside the protected /admin layout,
  // which re-provides the full dictionary after requireAdmin().
  const publicDict = { ...d, admin: {} as typeof d.admin };
  return (
    <html lang={locale} dir={dir} className={`${inter.variable} ${display.variable} ${arabic.variable} ${theme === "dark" ? "dark" : ""}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        <I18nProvider value={{ locale, d: publicDict, dir }}>{children}</I18nProvider>
      </body>
    </html>
  );
}
