import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme";
import { appUrl } from "@/lib/env";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Inter for body text and data (clear numerals), Plus Jakarta Sans for headings.
const body = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap" });
const display = Plus_Jakarta_Sans({ variable: "--font-display", subsets: ["latin"], display: "swap", weight: ["500", "600", "700", "800"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Agatesedge — Electrical & Electronics Marketplace", template: "%s · Agatesedge" },
  description:
    "Agatesedge is a multi-vendor marketplace for electrical supplies, computer networking, phones, laptops, solar and accessories from verified Nigerian vendors.",
  applicationName: "Agatesedge",
  metadataBase: new URL(appUrl()),
  openGraph: { siteName: "Agatesedge", type: "website", locale: "en_NG" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${display.variable} ${code.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
