import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "News Canvas Generator",
  description: "Generate sandboxed interactive HTML explainers from news stories."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
