interface TurnaroundGridOverlayProps {
  visible: boolean;
}

export function TurnaroundGridOverlay({ visible }: TurnaroundGridOverlayProps) {
  if (!visible) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden="true"
    >
      <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
        {/* Fine orthographic grid */}
        <defs>
          <pattern id="orthoGrid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="0.22"
            />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#orthoGrid)" />

        {/* Vertical symmetry centerline */}
        <line
          x1="50"
          y1="0"
          x2="50"
          y2="100"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth="0.38"
          strokeDasharray="1.8 1.2"
        />

        {/* Horizontal wheel contact baseline */}
        <line
          x1="0"
          y1="82"
          x2="100"
          y2="82"
          stroke="rgba(31,24,27,0.52)"
          strokeWidth="0.32"
          strokeDasharray="2 1.2"
        />

        {/* Horizontal cabin beltline guide */}
        <line
          x1="0"
          y1="56"
          x2="100"
          y2="56"
          stroke="rgba(255,255,255,0.48)"
          strokeWidth="0.24"
        />
      </svg>

      <div className="absolute right-3 top-3 font-mono text-[11px] font-medium tracking-wide text-white drop-shadow-sm">
        ORTHO GRID
      </div>
    </div>
  );
}
