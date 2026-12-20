import type { Metadata, Viewport } from "next";
import { brand } from "@/config/brand";
import { getLang } from "@/lib/i18n";
import "./globals.css";
import { ErrorCatcher } from "@/components/ErrorCatcher";

export const metadata: Metadata = {
  title: brand.name,
  description: brand.tagline.en,
  applicationName: brand.name,
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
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
        {children}
      </body>
    </html>
  );
}
