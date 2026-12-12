import type { ReactNode } from "react";

export interface PanelProps {
  id: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * Section shell: bare on paper for the phone, an ivory card on the laptop
 * (as in the W1/W2 sketches).
 */
export function Panel({ id, title, aside, children }: PanelProps) {
  return (
    <section
      aria-labelledby={id}
      className="min-w-0 lg:rounded-2xl lg:border lg:border-rule lg:bg-card lg:p-6"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id={id}
          className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[20px]"
        >
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
