import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BackToTop } from "@/components/back-to-top";
import { BRAND } from "@/content/brand";

const live = process.env.SITE_INDEXABLE === "true";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:4200"),
  title: { default: `${BRAND.name} | ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: "Sourced information on 30 cancer types, a careful symptom check, and verified cancer specialists you can book in Ghana.",
  openGraph: { type: "website", siteName: BRAND.name, locale: "en_GB" },
  twitter: { card: "summary_large_image" },
  robots: live ? undefined : { index: false, follow: false },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};
export const viewport: Viewport = { themeColor: "#ffffff" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB"><body className="theme-base">
      <a href="#main" className="btn btn-main btn-sm fixed left-4 top-3 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      {children}
      <BackToTop />
    </body></html>
  );
}
