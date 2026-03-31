interface ZexLogoProps {
  height?: number;
  className?: string;
}

export function ZexLogo({ height = 22, className }: ZexLogoProps) {
  const w = Math.round((72 / 28) * height);
  return (
    <svg
      viewBox="-2 -2 72 28"
      height={height}
      width={w}
      aria-label="ZEx"
      className={className}
      style={{ display: "block", flexShrink: 0 }}
    >
      {/* Z – IOTA blue */}
      <polygon
        points="0,0 20,0 20,5 6,19 20,19 20,24 0,24 0,19 14,5 0,5"
        fill="#2563eb"
      />
      {/* E */}
      <rect x="25" y="0" width="5" height="24" fill="#dde5f4" />
      <rect x="25" y="0" width="18" height="5" fill="#dde5f4" />
      <rect x="25" y="9.5" width="13" height="5" fill="#dde5f4" />
      <rect x="25" y="19" width="18" height="5" fill="#dde5f4" />
      {/* x – lowercase */}
      <path
        d="M48,6 L65,23 M65,6 L48,23"
        stroke="#dde5f4"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
