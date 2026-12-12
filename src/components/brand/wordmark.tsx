import { Coin } from "@/components/brand/coin";

export interface WordmarkProps {
  tone?: "paper" | "navy";
  className?: string;
}

export function Wordmark({ tone = "paper", className }: WordmarkProps) {
  const isNavy = tone === "navy";
  const prefixColor = isNavy ? "text-sun" : "text-violet";
  const suffixColor = isNavy ? "text-white" : "text-ink";

  return (
    <span
      role="img"
      aria-label="rkadompet"
      className={`inline-block font-display font-black leading-none tracking-[-0.01em] select-none ${
        className ?? ""
      }`}
    >
      <span aria-hidden="true" className={prefixColor}>
        rka
      </span>
      <span aria-hidden="true" className={suffixColor}>
        d
      </span>
      <Coin
        edge={isNavy ? "navy" : "ink"}
        mark="check"
        className="mx-[0.02em] inline-block h-[0.62em] w-[0.62em] -rotate-10 align-baseline"
      />
      <span aria-hidden="true" className={suffixColor}>
        mpet
      </span>
    </span>
  );
}
