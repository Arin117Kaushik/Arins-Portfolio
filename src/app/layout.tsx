import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { OPENING } from "@/journey/sound";
import { me } from "@/lib/content";
import "./globals.css";

// One lettering per world, picked for the object it is written on: a shop sign, a printed catalogue,
// a road billboard, a carved hall and an old lamp-lit town.
const west = localFont({ variable: "--font-west", src: "./fonts/holtwood-one-sc.woff2", weight: "400" });
const book = localFont({ variable: "--font-book", src: [{ path: "./fonts/im-fell-english.woff2", weight: "400", style: "normal" }, { path: "./fonts/im-fell-english-italic.woff2", weight: "400", style: "italic" }], adjustFontFallback: "Times New Roman" });
const city = localFont({ variable: "--font-city", src: "./fonts/big-shoulders.woff2", weight: "900", adjustFontFallback: false, preload: false });
const cityText = localFont({ variable: "--font-city-text", src: [{ path: "./fonts/saira-condensed-500.woff2", weight: "500" }, { path: "./fonts/saira-condensed-600.woff2", weight: "600" }], preload: false });
const code = localFont({ variable: "--font-code", src: "./fonts/jetbrains-mono.woff2", weight: "100 800", adjustFontFallback: false, preload: false }); // every screen in Night City
const armoury = localFont({ variable: "--font-armoury", src: "./fonts/grenze-gotisch.woff2", weight: "500 600", preload: false });
// the loading screen: a wide, machined face for the name, a visor read-out for the rest
const hull = localFont({ variable: "--font-hull", src: "./fonts/michroma.woff2", weight: "400" });
const visor = localFont({ variable: "--font-visor", src: [{ path: "./fonts/saira.woff2", weight: "400 600", style: "normal" }, { path: "./fonts/saira-italic.woff2", weight: "400 600", style: "italic" }] });
// the work page: the Roman capitals and the old book face the Frieren site itself is set in
const mage = localFont({ variable: "--font-mage", src: "./fonts/cinzel.woff2", weight: "400 500", adjustFontFallback: "Times New Roman", preload: false });
const spell = localFont({ variable: "--font-spell", src: [{ path: "./fonts/zen-old-mincho-400.woff2", weight: "400" }, { path: "./fonts/zen-old-mincho-500.woff2", weight: "500" }], adjustFontFallback: "Times New Roman", preload: false });
const nest = localFont({ variable: "--font-nest", src: "./fonts/bellefair.woff2", weight: "400", adjustFontFallback: "Times New Roman", preload: false });

export const metadata: Metadata = {
  title: { default: `${me.name}, a player who builds things`, template: `%s, ${me.name}` },
  description: me.about,
};
export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={[west, book, city, cityText, code, armoury, nest, hull, visor, mage, spell].map((f) => f.variable).join(" ")} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: OPENING }} />
        {children}
      </body>
    </html>
  );
}
