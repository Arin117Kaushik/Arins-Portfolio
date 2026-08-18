"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

// Terminal-style decrypt reveal: scrambled characters settle left-to-right
// into the real text on first scroll-into-view. Skips straight to the final
// text under prefers-reduced-motion.

const SCRAMBLE_CHARS = "!<>-_\\/[]{}—=+*^?#$%&01";

export default function DecryptText({
  text,
  className,
  style,
  as: Tag = "span",
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
  as?: "span" | "h1" | "h2" | "h3" | "div";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || done) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = text;
      setDone(true);
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        let frame = 0;
        const total = Math.max(14, text.length * 1.6);
        const id = setInterval(() => {
          frame++;
          const settled = Math.floor((frame / total) * text.length);
          el.textContent =
            text.slice(0, settled) +
            text
              .slice(settled)
              .split("")
              .map((ch) =>
                ch === " "
                  ? " "
                  : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0]
              )
              .join("");
          if (settled >= text.length) {
            clearInterval(id);
            el.textContent = text;
            setDone(true);
          }
        }, 28);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [text, done]);

  return (
    <Tag ref={ref as never} className={className} style={style} aria-label={text}>
      {text}
    </Tag>
  );
}
