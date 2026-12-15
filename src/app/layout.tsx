import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { PwaRegistration } from "@/components/pwa-registration";
import { LocaleProvider } from "@/lib/i18n/provider";
import { getRequestDictionary, resolveLocale } from "@/lib/i18n/locale";
import { createTranslator } from "@/lib/i18n/t";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveLocale();
  const t = createTranslator(locale, await getRequestDictionary());
  return {
    // Share links advertise an absolute image URL to IM crawlers, which cannot resolve a relative
    // one. `NEXT_PUBLIC_APP_URL` is the public origin; `AUTH_URL` is the same origin for deployments
    // that only configure the auth variable.
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3000"),
    applicationName: "NutriLens",
    title: { default: t("meta.title"), template: "%s · NutriLens" },
    description: t("meta.description"),
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "NutriLens" },
    icons: { icon: "/icon.svg", apple: "/icon.svg" },
  };
}

export const viewport: Viewport = {
  themeColor: "#101214",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Resolved from the `x-nutrilens-locale` header that `src/proxy.ts` sets on every
  // request. Reading headers() makes these routes dynamic, which is the documented cost
  // of serving a correct <html lang> from a single shared root layout.
  const locale = await resolveLocale();
  const dictionary = await getRequestDictionary();
  const t = createTranslator(locale, dictionary);
  return (
    <html lang={locale} className="dark" suppressHydrationWarning>
      <body className={`${sans.variable} ${display.variable} ${mono.variable} font-sans`}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:text-canvas">
          {t("header.skipToContent")}
        </a>
        <LocaleProvider locale={locale} dictionary={dictionary}>
          {children}
        </LocaleProvider>
        <PwaRegistration />
      </body>
    </html>
  );
}
