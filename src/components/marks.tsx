import type { WorldId } from "@/lib/content";

/** One small drawing per world: the traveller on the nav line, the cursor's heart and the card seal. */
export function Mark({ world }: { world: WorldId }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="mark">
      {world === "west" && <path d="M12 1.5l2 5.6 5.4-2.5-2.5 5.4 5.6 2-5.6 2 2.5 5.4-5.4-2.5-2 5.6-2-5.6-5.4 2.5 2.5-5.4-5.6-2 5.6-2-2.5-5.4 5.4 2.5zM12 9a3 3 0 100 6 3 3 0 000-6z" fill="currentColor" fillRule="evenodd" />}
      {world === "city" && <path d="M3 8h12l6 4-6 4H3l3-4z" fill="currentColor" />}
      {world === "armoury" && <path d="M12 1l4.2 8.4L12 23 7.8 9.4zM2.5 8l4 1.6 2 6zM21.5 8l-4 1.6-2 6z" fill="currentColor" />}
      {world === "nest" && <path d="M12 21c-4.5 0-7-2.8-7-6.2C5 11 8 9.5 8 6.5 8 4.8 7.2 3.4 6 2.5c3.4.2 5 2.6 6 5.5 1-2.9 2.6-5.3 6-5.5-1.2.9-2 2.3-2 4 0 3 3 4.5 3 8.3 0 3.4-2.5 6.2-7 6.2z" fill="currentColor" />}
      {world === "camp" && <path d="M12 2c1 4 5.5 6 5.5 11.5A5.5 5.5 0 0112 19a5.5 5.5 0 01-5.5-5.5C6.5 10.5 9 9.5 9 6.5c1.5.8 2.3 2 2.5 3.5C12.8 8 12.8 5 12 2zM4 20.5h16v1.6H4z" fill="currentColor" />}
    </svg>
  );
}

/** The ring, seen from a little above. */
export const Halo = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="halo" fill="none" stroke="currentColor">
    <ellipse cx="12" cy="12" rx="10.4" ry="6.2" strokeWidth="1.2" transform="rotate(-24 12 12)" />
    <ellipse cx="12" cy="12" rx="8.6" ry="4.6" strokeWidth="2" transform="rotate(-24 12 12)" />
  </svg>
);

export const Note = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M9.5 4.2l10-2.2v13.3a3.2 2.6 0 11-1.8-2.3V6.7L11.3 8.1v9.7a3.2 2.6 0 11-1.8-2.3z" fill="currentColor" />
    {!on && <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
  </svg>
);

export const Calm = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    {on ? <path d="M3 8h18M3 12h18M3 16h18" /> : <path d="M3 8c3-3 6 3 9 0s6 3 9 0M3 12c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0" />}
  </svg>
);
