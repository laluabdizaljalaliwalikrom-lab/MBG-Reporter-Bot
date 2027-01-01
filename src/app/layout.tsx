import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { DM_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import { ThemeProvider } from "@/context/ThemeContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { PeriodProvider } from "@/context/PeriodContext";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

export const metadata: Metadata = {
  title: "MyGizi — Sistem Operasional & Keuangan Terpadu",
  description:
    "MyGizi: Sistem Operasional, Logistik, Gizi, dan Keuangan Terpadu — dikembangkan oleh tanpaharta007",
  authors: [{ name: "tanpaharta007" }],
  creator: "tanpaharta007",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MyGizi",
  },
};

export const viewport: Viewport = {
  themeColor: "#5d87ff",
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
      className={`${dmSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {SUPABASE_URL && (
          <link rel="preconnect" href={SUPABASE_URL} />
        )}
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        <meta name="theme-color" content="#5d87ff" />
        <Script src="/theme-init.js" strategy="beforeInteractive" />
      </head>
      <body
        className={`${dmSans.className} min-h-full flex flex-col bg-background text-foreground`}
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
