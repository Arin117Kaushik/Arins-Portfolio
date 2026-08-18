// Abstract, non-proprietary workflow diagram — short stage labels linked
// by a traveling pulse. Stands in for a real screenshot the underlying
// work projects can't legally show; explains the mechanism instead.

export default function WorkflowDiagram({
  stages,
  accent,
}: {
  stages: string[];
  accent: string;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-y-1.5 font-mono text-[9px] tracking-[0.1em] text-dim">
      {stages.map((s, i) => (
        <div key={s} className="flex items-center">
          <span
            className="whitespace-nowrap rounded-sm border px-2 py-1"
            style={{ borderColor: `${accent}55`, color: accent }}
          >
            {s}
          </span>
          {i < stages.length - 1 && (
            <span
              className="relative mx-1.5 h-px w-6 overflow-hidden bg-white/10"
              aria-hidden
            >
              <span
                className="workflow-pulse absolute inset-y-0 left-0 w-2"
                style={{
                  background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                  animationDelay: `${i * 0.3}s`,
                }}
              />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
