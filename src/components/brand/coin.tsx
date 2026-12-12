export interface CoinProps {
  size?: number;
  edge?: "ink" | "navy";
  mark?: "check" | "none";
  className?: string;
}

const EDGE_COLOR = {
  ink: "#22202B",
  navy: "#1F2A5C",
} as const;

export function Coin({
  size,
  edge = "ink",
  mark = "check",
  className,
}: CoinProps) {
  const stroke = EDGE_COLOR[edge];

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx={50}
        cy={50}
        r={46.5}
        fill="#FFD54A"
        stroke={stroke}
        strokeWidth={7}
      />
      <circle
        cx={50}
        cy={50}
        r={33}
        fill="none"
        stroke={stroke}
        strokeWidth={3}
      />
      {mark === "check" ? (
        <path
          d="M30 52 L45 66 L72 36"
          fill="none"
          stroke={stroke}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}
