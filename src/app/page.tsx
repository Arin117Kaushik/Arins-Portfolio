import { preload } from "react-dom";
import Site from "@/components/Site";

export default function Home() {
  for (const n of ["land", "hull", "planet", "sky"]) preload(`/ring/${n}.webp`, { as: "image" });
  return <Site />;
}
