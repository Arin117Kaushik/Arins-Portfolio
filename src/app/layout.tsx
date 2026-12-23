import type { Metadata, Viewport } from "next";
import { Bellefair, Big_Shoulders, Cinzel, Grenze_Gotisch, Holtwood_One_SC, IM_Fell_English, Michroma, Saira, Saira_Condensed, Zen_Old_Mincho } from "next/font/google";
import { me } from "@/lib/content";
import "./globals.css";

// One lettering per world, picked for the object it is written on: a shop sign, a printed catalogue,
// a road billboard, a carved hall and an old lamp-lit town.
const west = Holtwood_One_SC({ variable: "--font-west", subsets: ["latin"], weight: "400" });
const book = IM_Fell_English({ variable: "--font-book", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const city = Big_Shoulders({ variable: "--font-city", adjustFontFallback: false, subsets: ["latin"], weight: ["900"], preload: false });
const cityText = Saira_Condensed({ variable: "--font-city-text", subsets: ["latin"], weight: ["500", "600"], preload: false });
const armoury = Grenze_Gotisch({ variable: "--font-armoury", subsets: ["latin"], weight: ["500", "600"], preload: false });
// the loading screen: a wide, machined face for the name, a visor read-out for the rest
const hull = Michroma({ variable: "--font-hull", subsets: ["latin"], weight: "400" });
const visor = Saira({ variable: "--font-visor", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"] });
// the work page: the Roman capitals and the old book face the Frieren site itself is set in
const mage = Cinzel({ variable: "--font-mage", subsets: ["latin"], weight: ["400", "500"], preload: false });
const spell = Zen_Old_Mincho({ variable: "--font-spell", subsets: ["latin"], weight: ["400", "500"], preload: false });
const nest = Bellefair({ variable: "--font-nest", subsets: ["latin"], weight: "400", preload: false });

export const metadata: Metadata = {
  metadataBase: process.env.SITE_ORIGIN ? new URL(process.env.SITE_ORIGIN) : undefined, // Vercel fills this in by itself
  title: { default: `${me.name}, a player who builds things`, template: `%s, ${me.name}` },
  description: me.about,
};
export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={[west, book, city, cityText, armoury, nest, hull, visor, mage, spell].map((f) => f.variable).join(" ")} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
