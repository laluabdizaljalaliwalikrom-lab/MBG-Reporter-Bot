import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Outfit, Geist_Mono } from "next/font/google";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import { ThemeProvider } from "@/context/ThemeContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { PeriodProvider } from "@/context/PeriodContext";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

export const metadata: Metadata = {
  title: "MBG Reporter - Badan Gizi Nasional",
  description:
    "Sistem pelaporan Makanan Bergizi Gratis (MBG) untuk Satuan Pelayanan Pemenuhan Gizi (SPPG)",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MBG Reporter",
  },
};

export const viewport: Viewport = {
  themeColor: "#071e49",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${outfit.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {SUPABASE_URL && (
          <link rel="preconnect" href={SUPABASE_URL} />
        )}
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        <meta name="theme-color" content="#071e49" />
        <Script src="/theme-init.js" strategy="beforeInteractive" />
      </head>
      <body
        className="min-h-full flex flex-col bg-gray-50 dark:bg-gray-900 font-outfit text-gray-800 dark:text-gray-100"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <PeriodProvider>
            <SidebarProvider>
              {children}
            </SidebarProvider>
          </PeriodProvider>
        </ThemeProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
