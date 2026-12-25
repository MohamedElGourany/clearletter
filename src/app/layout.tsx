import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Clearletter",
  description: "Turns a confusing official letter into plain language, a to-do list and calendar deadlines.",
};
export const viewport: Viewport = { themeColor: "#2b5c8f" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
