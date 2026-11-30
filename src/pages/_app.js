import "@/styles/globals.css";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import { Outfit } from "next/font/google";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export default function App({ Component, pageProps: { session, ...pageProps } }) {
  return (
    <SessionProvider
      session={session}
      refetchInterval={5 * 60}
      refetchOnWindowFocus={false}
    >
      <ThemeProvider>
        <LanguageProvider>
          <div className={`${outfit.variable} min-h-[100dvh] bg-background font-sans text-foreground antialiased`}>
            <Component {...pageProps} />
            <Toaster richColors position="top-right" />
          </div>
        </LanguageProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
