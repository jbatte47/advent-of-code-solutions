import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wizzleby's Workbench | Advent of Code",
  description: "A local Advent of Code workshop for testing solutions, keeping attempt evidence, and learning with Wizzleby.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
