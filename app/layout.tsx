import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/context/ToastContext";
import { AuthProvider } from "@/context/AuthContext";
import { SupportChatProvider } from "@/context/SupportChatContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HospitalityOS — Platform Super Admin Console",
  description:
    "Multi-tenant Hospitality & POS SaaS Super Admin Platform Console for tenant provisioning, governance, billing, and security.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f4f3ef] text-zinc-900">
        <ToastProvider>
          <AuthProvider>
            <SupportChatProvider>{children}</SupportChatProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
