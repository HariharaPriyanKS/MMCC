import type { Metadata } from "next";
import { Sora, Noto_Serif_Tamil } from "next/font/google";
import "./globals.css";

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700"]
});

const tamil = Noto_Serif_Tamil({
  subsets: ["tamil"],
  variable: "--font-serif",
  weight: ["400", "600", "700"]
});

export const metadata: Metadata = {
  title: "Madurai Clean City",
  description: "Citizen reporting, worker tasks, and ward officer dashboard for a cleaner Madurai."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ta" className={`${sora.variable} ${tamil.variable}`}>
      <body className="min-h-screen font-[var(--font-sans)]">
        {children}
      </body>
    </html>
  );
}
