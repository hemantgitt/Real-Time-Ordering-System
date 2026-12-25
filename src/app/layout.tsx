import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Parosa",
  description: "Scan the QR code on your table to see the menu and order.",
};

// viewport-fit=cover lets the dashboard bars sit under the notch and home indicator, padded with safe-area insets.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${playfair.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Applies a saved dark theme before the first paint, only on pages that offer the switch (no flash of light). */}
        <Script id="theme-init" strategy="beforeInteractive">
          {`try{if(/^\\/(dashboard|m|order)(\\/|$)/.test(location.pathname)&&localStorage.getItem("parosa-theme")==="dark")document.documentElement.classList.add("dash-dark")}catch(e){}`}
        </Script>
        {children}
      </body>
    </html>
  );
}
