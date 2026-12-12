export const STAMP_WORD = {
  hemat: "HEMAT",
  pas: "PAS",
  jebol: "JEBOL",
} as const;

export type StampKind = "hemat" | "pas" | "jebol" | "check" | "pending";
export type StampTone = "paper" | "navy";

export interface StampProps {
  kind: StampKind;
  size?: number;
  word?: string;
  value?: string;
  tone?: StampTone;
  rotate?: number;
  label: string;
  className?: string;
}

const DEFAULT_ROTATE: Record<StampKind, number> = {
  hemat: -9,
  pas: 6,
  jebol: -4,
  check: 0,
  pending: 0,
};

interface StampPalette {
  stroke: string;
  fill: string;
  fillOpacity: number;
  text: string;
}

function getPalette(kind: StampKind, tone: StampTone): StampPalette {
  if (kind === "pending") {
    return {
      stroke: "var(--color-faint)",
      fill: "none",
      fillOpacity: 0,
      text: tone === "navy" ? "var(--color-on-navy)" : "var(--color-mute)",
    };
  }

  if (tone === "navy") {
    if (kind === "pas") {
      return {
        stroke: "var(--color-pas-light)",
        fill: "var(--color-pas-light)",
        fillOpacity: 0.15,
        text: "var(--color-pas-light)",
      };
    }
    if (kind === "jebol") {
      return {
        stroke: "var(--color-jebol-light)",
        fill: "var(--color-jebol-light)",
        fillOpacity: 0.15,
        text: "var(--color-jebol-light)",
      };
    }
    return {
      stroke: "var(--color-hemat-light)",
      fill: "var(--color-hemat-light)",
      fillOpacity: 0.15,
      text: "var(--color-hemat-light)",
    };
  }

  if (kind === "pas") {
    return {
      stroke: "var(--color-pas)",
      fill: "var(--color-pas)",
      fillOpacity: 0.12,
      text: "var(--color-pas-ink)",
    };
  }
  if (kind === "jebol") {
    return {
      stroke: "var(--color-jebol)",
      fill: "var(--color-jebol)",
      fillOpacity: 0.12,
      text: "var(--color-jebol-ink)",
    };
  }
  return {
    stroke: "var(--color-hemat)",
    fill: "var(--color-hemat)",
    fillOpacity: 0.12,
    text: "var(--color-hemat-ink)",
  };
}

function burstPoints(
  center: number,
  outerRadius: number,
  innerRadius: number,
  spikes: number,
): string {
  const vertices: string[] = [];
  const step = Math.PI / spikes;

  for (let i = 0; i < spikes * 2; i += 1) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + i * step;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    vertices.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }

  return vertices.join(" ");
}

export function Stamp({
  kind,
  size = 32,
  word,
  value,
  tone = "paper",
  rotate,
  label,
  className,
}: StampProps) {
  const center = size / 2;
  const outerRadius = center - 1.5;
  const angle = rotate ?? DEFAULT_ROTATE[kind];
  const palette = getPalette(kind, tone);

  const hasWord = Boolean(word);
  const hasValue = Boolean(value);

  const inset = size * 0.08;
  const squareSide = size - inset * 2;
  const squareRadius = size * 0.26;
  const innerRingRadius = outerRadius - 3;

  const checkPath = `M${(size * 0.31).toFixed(2)} ${(size * 0.52).toFixed(
    2,
  )} L${(size * 0.45).toFixed(2)} ${(size * 0.65).toFixed(2)} L${(
    size * 0.7
  ).toFixed(2)} ${(size * 0.37).toFixed(2)}`;
  const checkStrokeWidth = Math.max(1.8, Number((size * 0.075).toFixed(2)));

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      overflow="visible"
      className={className ? `shrink-0 ${className}` : "shrink-0"}
    >
      <g
        transform={
          angle !== 0 ? `rotate(${angle} ${center} ${center})` : undefined
        }
      >
        {kind === "hemat" || kind === "check" ? (
          <>
            <circle
              cx={center}
              cy={center}
              r={outerRadius}
              stroke={palette.stroke}
              strokeWidth={1.8}
              fill={palette.fill}
              fillOpacity={palette.fillOpacity}
            />
            {innerRingRadius > 1 ? (
              <circle
                cx={center}
                cy={center}
                r={innerRingRadius}
                stroke={palette.stroke}
                strokeWidth={0.8}
                fill="none"
              />
            ) : null}
          </>
        ) : null}

        {kind === "pas" ? (
          <rect
            x={inset}
            y={inset}
            width={squareSide}
            height={squareSide}
            rx={squareRadius}
            stroke={palette.stroke}
            strokeWidth={1.8}
            fill={palette.fill}
            fillOpacity={palette.fillOpacity}
          />
        ) : null}

        {kind === "jebol" ? (
          <polygon
            points={burstPoints(center, outerRadius, outerRadius * 0.86, 18)}
            stroke={palette.stroke}
            strokeWidth={1.8}
            strokeLinejoin="round"
            fill={palette.fill}
            fillOpacity={palette.fillOpacity}
          />
        ) : null}

        {kind === "pending" ? (
          <circle
            cx={center}
            cy={center}
            r={outerRadius}
            stroke={palette.stroke}
            strokeWidth={1.6}
            strokeDasharray="3 3"
            fill="none"
          />
        ) : null}

        {kind === "check" ? (
          <path
            d={checkPath}
            fill="none"
            stroke={palette.stroke}
            strokeWidth={checkStrokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {kind !== "check" && hasWord && hasValue ? (
          <>
            <text
              x={center}
              y={center - size * 0.13}
              textAnchor="middle"
              dominantBaseline="central"
              fill={palette.text}
              fontFamily="var(--font-stamp)"
              fontWeight={700}
              fontSize={size * 0.19}
              letterSpacing={0.5}
            >
              {word}
            </text>
            <text
              x={center}
              y={center + size * 0.11}
              textAnchor="middle"
              dominantBaseline="central"
              fill={palette.text}
              fontFamily="var(--font-stamp)"
              fontWeight={700}
              fontSize={size * 0.27}
            >
              {value}
            </text>
          </>
        ) : null}

        {kind !== "check" && !hasWord && hasValue ? (
          <text
            x={center}
            y={center}
            textAnchor="middle"
            dominantBaseline="central"
            fill={palette.text}
            fontFamily="var(--font-stamp)"
            fontWeight={700}
            fontSize={size * 0.3}
          >
            {value}
          </text>
        ) : null}

        {kind !== "check" && hasWord && !hasValue ? (
          <text
            x={center}
            y={center}
            textAnchor="middle"
            dominantBaseline="central"
            fill={palette.text}
            fontFamily="var(--font-stamp)"
            fontWeight={700}
            fontSize={size * 0.25}
            letterSpacing={0.5}
          >
            {word}
          </text>
        ) : null}
      </g>
    </svg>
  );
}
