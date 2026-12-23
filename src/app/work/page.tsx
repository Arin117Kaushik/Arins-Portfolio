import type { Metadata } from "next";
import Grimoire from "@/components/Grimoire";
import { me } from "@/lib/content";

export const metadata: Metadata = { title: "Work", description: `Projects by ${me.name}.` };

export default function Work() { return <Grimoire />; }
