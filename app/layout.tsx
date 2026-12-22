import { site, indexable } from "@/lib/site";
import { Providers } from "./providers";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Krikbuzz Live | Match centre",
  description:
    "Follow the demo cricket match with live scores and ball-by-ball updates.",
  metadataBase: site,
  alternates: { canonical: "/" },
  robots: { index: indexable, follow: indexable },
  openGraph: {
    title: "Krikbuzz Live | Match centre",
    description:
      "Live cricket simulation with over predictions, fan chat and a scorecard.",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Krikbuzz Live | Match centre",
    description: "Follow the five-over demo and call the next over.",
    images: ["/opengraph-image"],
  },
};

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
