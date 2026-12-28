import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Invoice Recovery Assistant — Accounts Receivable & Follow-Up Platform",
  description:
    "Multi-currency accounts receivable, automated payment reminders, and client response tracking for B2B businesses, agencies, and consultants.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  );
}
