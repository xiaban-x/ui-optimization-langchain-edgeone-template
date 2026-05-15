import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "UI Optimization Agent",
  description: "AI-powered UI design and optimization with live A2UI preview",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[var(--bg-secondary)] antialiased">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
