// src/app/layout.tsx
import type { Metadata } from "next";
import { Inter, Oswald, Share_Tech_Mono, Yellowtail } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Analytics } from "./analytics";
import { TEAM } from "@/lib/team";

// Texto general
const body = Inter({ subsets: ["latin"], variable: "--font-body" });
// Títulos: condensada y robusta
const heading = Oswald({ subsets: ["latin"], variable: "--font-heading" });
// Números y resultados: estilo marcador
const scoreboard = Share_Tech_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-scoreboard",
});
// Nombre del equipo: cursiva de jersey
const jersey = Yellowtail({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-jersey",
});

export const metadata: Metadata = {
  title: {
    default: TEAM.name,
    template: `%s · ${TEAM.name}`,
  },
  description: `${TEAM.tagline}: roster, calendario, resultados, estadísticas y pagos de ${TEAM.name}.`,
  applicationName: TEAM.name,
};

const GA_TRACKING_ID = process.env.NEXT_PUBLIC_GA_ID;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Google Analytics */}
        {GA_TRACKING_ID && (
          <>
            <Script
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
            />
            <Script
              id="google-analytics"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${GA_TRACKING_ID}', {
                    page_path: window.location.pathname,
                  });
                `,
              }}
            />
          </>
        )}
      </head>
      <body className={`${body.variable} ${heading.variable} ${scoreboard.variable} ${jersey.variable}`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Navbar />
          <main className="min-h-screen bg-background">
            {children}
          </main>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}