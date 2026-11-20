import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme";
import { appUrl } from "@/lib/env";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// One engineering-flavoured family for the whole interface (IBM Plex Sans has clear,
// tabular numerals for prices and tables) and its mono cut for order numbers and SKUs.
const body = IBM_Plex_Sans({ variable: "--font-sans", subsets: ["latin"], display: "swap" });
const code = IBM_Plex_Mono({ variable: "--font-code", subsets: ["latin"], display: "swap", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "Agatesedge | Electrical & Electronics Marketplace", template: "%s | Agatesedge" },
  description:
    "Agatesedge is a multi-vendor marketplace for electrical supplies, computer networking, phones, laptops, solar and accessories from verified Nigerian vendors.",
  applicationName: "Agatesedge",
  metadataBase: new URL(appUrl()),
  openGraph: { siteName: "Agatesedge", type: "website", locale: "en_NG" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${code.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
