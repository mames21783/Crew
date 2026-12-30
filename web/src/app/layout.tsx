import type { Metadata, Viewport } from "next";
import { brand } from "@/config/brand";
import { getLang } from "@/lib/i18n";
import "./globals.css";
import { Suspense } from "react";
import { Trail } from "@/components/Trail";
import { ErrorCatcher } from "@/components/ErrorCatcher";

export const metadata: Metadata = {
  title: brand.name,
  description: brand.tagline.en,
  applicationName: brand.name,
  // iPhones don't take an SVG for the home screen: without a PNG they show a plain letter.
  icons: { icon: "/icon.svg", apple: "/icon-180.png" },
  // iPhones turn phone numbers and dates in plain text into links before React starts,
  // which breaks the page's first load (React error 418). Numbers people should tap are real tel: links.
  formatDetection: { telephone: false, date: false, address: false, email: false, url: false },
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: brand.primaryColor,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html lang={lang} className="h-full antialiased">
      <body className="min-h-full">
        <ErrorCatcher />
        <Suspense fallback={null}><Trail /></Suspense>
        {children}
      </body>
    </html>
  );
}
