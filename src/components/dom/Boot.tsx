"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { audio } from "@/lib/audio";
import { useUIStore } from "@/lib/store";

const BOOT_LINES = [
  "ARIN.SYS v2.0 — save file found",
  "mounting worlds: frontier / neon / depths / voxel",
  "calibrating particle field .......... 30,000 OK",
  "audio driver .......... ready",
];

const LINE_DELAY = 520;

const TITLE_LETTERS = "SAVE FILE".split("");

const titleContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04, delayChildren: 0.1 } },
};

const titleLetter = {
  hidden: { opacity: 0, y: -18, rotateX: 90 },
  show: {
    opacity: 1,
    y: 0,
    rotateX: 0,
    transition: { type: "spring" as const, stiffness: 280, damping: 18 },
  },
};

export default function Boot() {
  const booted = useUIStore((s) => s.booted);
  const setBooted = useUIStore((s) => s.setBooted);
  const [lines, setLines] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (booted) return;
    if (lines >= BOOT_LINES.length) {
      const t = setTimeout(() => setReady(true), 350);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setLines((n) => n + 1), LINE_DELAY);
    return () => clearTimeout(t);
  }, [lines, booted]);

  const start = () => {
    if (!ready) return;
    let muted = false;
    try {
      muted = localStorage.getItem("snd") === "0";
    } catch {}
    if (!muted && !audio.enabled) {
      audio.toggle();
      window.dispatchEvent(new Event("snd-change"));
    }
    setBooted(true);
  };

  return (
    <AnimatePresence>
      {!booted && (
        <motion.div
          key="boot-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
          onClick={start}
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-bg font-mono"
          style={{ cursor: ready ? "pointer" : "default" }}
        >
          <div className="w-[min(520px,88vw)]">
            <motion.div
              variants={titleContainer}
              initial="hidden"
              animate="show"
              className="text-xs tracking-[0.2em] text-signal"
              style={{ perspective: 400 }}
            >
              {TITLE_LETTERS.map((ch, i) => (
                <motion.span
                  key={i}
                  variants={titleLetter}
                  style={{ display: "inline-block", whiteSpace: "pre" }}
                >
                  {ch}
                </motion.span>
              ))}
              <span className="cursor-blink">_</span>
            </motion.div>

            <div className="mt-6 min-h-[7.5rem] space-y-2 text-[11px] leading-relaxed text-dim">
              {BOOT_LINES.slice(0, lines).map((l, i) => (
                <motion.div
                  key={l}
                  initial={{ opacity: 0, x: -10, y: -6 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.28, ease: "easeOut", delay: i * 0.04 }}
                >
                  <span className="text-signal/60">{">"}</span> {l}
                </motion.div>
              ))}
            </div>

            <div className="mt-6 h-px w-full bg-white/10">
              <motion.div
                className="h-full bg-signal/80"
                animate={{ width: `${(lines / BOOT_LINES.length) * 100}%` }}
                transition={{ duration: 0.4, ease: "easeOut" }}
              />
            </div>

            {ready && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 22 }}
                className="mt-10 text-center"
              >
                <div className="text-sm tracking-[0.35em] text-ink">
                  <span className="cursor-blink">▶</span> PRESS START
                </div>
                <div className="mt-3 text-[10px] tracking-wider text-dim/60">
                  sound on — toggle anytime, bottom right
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
