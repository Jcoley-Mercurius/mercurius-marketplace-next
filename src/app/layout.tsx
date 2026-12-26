import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LIGHT_ONLY_LAUNCH } from "@/components/theme/themeMode";
import { SiteAnalytics } from "@/components/providers/SiteAnalytics";
import { AnalyticsConsent } from "@/components/analytics/AnalyticsConsent";

export const metadata: Metadata = {
  title: "Mercurius Marketplace",
  description: "Managed home services with local providers throughout Lee County, Florida",
};

// Native controls, scrollbars and autofill follow the light palette (DEC-2026-026).
export const viewport: Viewport = {
  colorScheme: LIGHT_ONLY_LAUNCH ? "light" : "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The font variables sit on <html>: the theme's --font-sans and --font-display are declared on
    // :root and read --font-geist-sans there. Set on <body>, it did not resolve and text fell back
    // to the system font (TRACE-216).
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="antialiased">
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <MotionProvider>
          <ThemeProvider>
            <AuthProvider>
              {children}
              <Toaster />
              <AnalyticsConsent />
            </AuthProvider>
          </ThemeProvider>
        </MotionProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
