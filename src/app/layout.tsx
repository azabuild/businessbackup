import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { ReactNode } from "react";

export const metadata: Metadata = {
  title: "BusinessBackup — Automated backups for small businesses",
  description:
    "Self-hosted backup dashboard for small businesses: files and databases, encrypted, verified, and restorable.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('bb-theme')==='dark'||(!localStorage.getItem('bb-theme')&&matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}`,
          }}
        />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:bg-white focus:p-2"
        >
          Skip to main content
        </a>
        <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
            <Link
              href="/"
              className="text-lg font-bold text-slate-900 no-underline dark:text-white"
            >
              BusinessBackup
            </Link>
            <nav aria-label="Main navigation" className="flex flex-wrap gap-4 text-sm">
              <Link href="/">Dashboard</Link>
              <Link href="/jobs">Backup jobs</Link>
              <Link href="/backups">Backups</Link>
              <Link href="/settings">Settings</Link>
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 py-6">
          {children}
        </main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500 dark:text-slate-400">
          BusinessBackup — by Aza Ashraful (@azabuild), Founder &amp; Developer. Open source under
          the MIT licence. Your data stays on your own server.
        </footer>
      </body>
    </html>
  );
}
