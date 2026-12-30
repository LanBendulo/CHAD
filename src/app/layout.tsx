import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { AppProvider } from "@/data/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "CHAD",
  description: "My macro and workout tracker.",
  applicationName: "CHAD",
  appleWebApp: { capable: true, title: "CHAD", statusBarStyle: "black-translucent" },
  // Next.js only writes the newer name of this tag. iPhones have long used this one.
  other: { "apple-mobile-web-app-capable": "yes" },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0d1416",
};

// Runs before the first paint, so a light theme never flashes dark. The status bar text is white unless told otherwise.
const startTheme = `try {
  var theme = localStorage.getItem("theme");
  if (theme) document.documentElement.dataset.theme = theme;
  if (theme === "light" || (theme === "system" && matchMedia("(prefers-color-scheme: light)").matches))
    document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').content = "default";
} catch (e) {}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: startTheme }} />
        <AppProvider>
          <Shell>{children}</Shell>
        </AppProvider>
      </body>
    </html>
  );
}
