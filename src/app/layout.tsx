import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AppProvider } from "@/components/providers/app-provider";
import { ToastProvider } from "@/components/ui/toast";
import { ServiceWorker } from "@/components/providers/service-worker";
import { NativeBridge } from "@/components/providers/native-bridge";
import { buildCsp } from "@/lib/security/csp";

const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "ENTRE NOUS", template: "%s · ENTRE NOUS" },
  description: "Deux cœurs, une histoire, mille découvertes. Un jeu pour mieux se connaître à deux.",
  applicationName: "ENTRE NOUS",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "ENTRE NOUS", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192" }, { url: "/icons/icon-512.png", sizes: "512x512" }],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#FAF8F4",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const csp = buildCsp(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NODE_ENV === "development");

const themeScript = `try{var t=localStorage.getItem('entre-nous-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${playfair.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={csp} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <AppProvider>
            <ToastProvider>
              {children}
              <NativeBridge />
            </ToastProvider>
          </AppProvider>
        </ThemeProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
