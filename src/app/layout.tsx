import type { Metadata } from "next";
import AuthProvider from "@/components/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grand Singapore Auto",
  description: "Five districts. Five jobs. One very fine city.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-void font-hud text-[15px]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
