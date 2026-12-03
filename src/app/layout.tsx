import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE.title, template: "%s | SocialHub" },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ["social network", "friends", "stories", "messenger", "groups", "photos", "SocialHub"],
  // the app is behind a login: only the public pages (login / sign-up) are indexed, see robots.ts
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    locale: "en_US",
    // image: src/app/opengraph-image.tsx (generated 1200×630)
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
  ...(process.env.NEXT_PUBLIC_IOS_APP_ID && { itunes: { appId: process.env.NEXT_PUBLIC_IOS_APP_ID } }), // Smart App Banner on iOS Safari
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F0F2F5" }, { media: "(prefers-color-scheme: dark)", color: "#18191A" }], width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
