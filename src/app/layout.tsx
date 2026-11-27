import type { Metadata } from "next";
import { Bricolage_Grotesque, Schibsted_Grotesk } from "next/font/google";
import { ModeProvider } from "@/components/mode";
import { TopNav } from "@/components/shell/top-nav";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin", "latin-ext"],
});

const body = Schibsted_Grotesk({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: "Kinnect",
    template: "%s | Kinnect",
  },
  description: "Sieć, w której kariera i życie prywatne spotykają się w jednym miejscu.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <ModeProvider>
          <TopNav />
          <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-5 pb-24 md:pb-10">
            {children}
          </main>
        </ModeProvider>
      </body>
    </html>
  );
}
