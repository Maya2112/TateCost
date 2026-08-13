import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NavegacionInferior } from "@/components/ui/navegacion-inferior";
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
  title: "Taquizas",
  description: "Costeo y cotización para taquizas",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <main className="flex-1">{children}</main>
        <NavegacionInferior />
      </body>
    </html>
  );
}
