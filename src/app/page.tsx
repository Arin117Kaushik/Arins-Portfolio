import { preload } from "react-dom";
import Site from "@/components/Site";
import { base } from "@/lib/content";

export default function Home() {
  for (const n of ["land", "hull", "planet", "sky"]) preload(`${base}/ring/${n}.webp`, { as: "image" });
  return <Site />;
}
