import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { UpdateCheck } from "@/components/UpdateCheck";
import { brand } from "@/config/brand";
import { theme, themeCss } from "@/config/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: brand.displayName,
  description: brand.description,
  applicationName: brand.displayName,
  // iPhone home screen app: opens full screen with its own name under the icon (MOB-1).
  appleWebApp: {
    capable: true,
    title: brand.shortName,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: theme.themeColor },
    { media: "(prefers-color-scheme: dark)", color: theme.themeColorDark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Colors, text sizes, and spacing from theme.ts, as CSS variables. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Reads the screen's address, so it waits for the page like any other part. */}
        <Suspense>
          <UpdateCheck />
        </Suspense>
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
