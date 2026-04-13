import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PhoneCRM – Gestion de prospection téléphonique",
  description: "CRM de phoning pour gérer vos leads et suivi d'appels",
};

import VantaBackground from "@/components/VantaBackground";
import { Toaster } from "@/components/ui/toaster";
import { Analytics } from "@vercel/analytics/next";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="light">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased selection:bg-accent/30`}
      >
        <div className="relative z-0">
          {children}
        </div>
        <Toaster />
        <Analytics />
      </body>

    </html>
  );
}
