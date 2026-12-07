import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import Toasts from "@/components/shell/Toasts";
import "./globals.css";

// Same families and weights the original loaded from Google Fonts, now self-hosted under their
// real family names. The stylesheet uses those names directly (not the --font-* variables): the
// variables also list an Arial-based fallback face, which would draw characters the fonts lack
// (e.g. "→") in Arial instead of the system font the original page used.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Agrofix: Commodity Intelligence and Synthetic Markets",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The dark-mode class is toggled on <html> at runtime, as in the original.
    <html lang="en" className={`${jakarta.variable} ${instrument.variable}`} suppressHydrationWarning>
      <body>
        <Toasts />
        {children}
      </body>
    </html>
  );
}
