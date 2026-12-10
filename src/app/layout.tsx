import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Garet comes in two weights: normal and medium text use Book, semibold and bold use Heavy.
const garet = localFont({
  src: [
    { path: "./fonts/Garet-Book.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Garet-Heavy.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-garet",
});

export const metadata: Metadata = {
  title: "Nippon CRM",
  description: "Sales CRM",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={garet.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
