"use client";

import { type KeyboardEvent, useRef, useSyncExternalStore } from "react";
import {
  parseThemeChoice,
  THEME_STORAGE_KEY,
  type ThemeChoice,
} from "@/lib/theme";

const listeners = new Set<() => void>();

function getStoredTheme(): ThemeChoice {
  try {
    return parseThemeChoice(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseThemeChoice(document.documentElement.dataset.theme);
  }
}

function getServerTheme(): ThemeChoice {
  return "auto";
}

function syncDocumentTheme(choice: ThemeChoice) {
  if (choice === "auto") {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = choice;
  }
}

function applyTheme(choice: ThemeChoice) {
  try {
    if (choice === "auto") {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, choice);
    }
  } catch {
    // Ignore storage errors in private browsing modes.
  }

  syncDocumentTheme(choice);

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      syncDocumentTheme(getStoredTheme());
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function AutoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.8" />
      <path d="M10 3a7 7 0 0 1 0 14V3Z" fill="currentColor" />
    </svg>
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16.2 12.1A6.5 6.5 0 0 1 7.9 3.8a6.5 6.5 0 1 0 8.3 8.3Z" />
    </svg>
  );
}

const OPTIONS: ReadonlyArray<{
  value: ThemeChoice;
  label: string;
  Icon: ({ className }: { className?: string }) => React.JSX.Element;
}> = [
  { value: "auto", label: "Otomatis", Icon: AutoIcon },
  { value: "light", label: "Terang", Icon: SunIcon },
  { value: "dark", label: "Gelap", Icon: MoonIcon },
];

export function ThemeSwitcher() {
  const choice = useSyncExternalStore(
    subscribe,
    getStoredTheme,
    getServerTheme,
  );
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % OPTIONS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + OPTIONS.length) % OPTIONS.length;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    applyTheme(OPTIONS[nextIndex].value);
    buttonRefs.current[nextIndex]?.focus();
  }

  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Tema"
        className="grid grid-cols-3 gap-1 rounded-xl border border-rule bg-paper p-1"
      >
        {OPTIONS.map((option, index) => {
          const selected = choice === option.value;
          const Icon = option.Icon;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => applyTheme(option.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-colors ${
                selected ? "bg-ink text-paper" : "text-mute hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-[13px] leading-relaxed text-mute">
        Otomatis ikut setelan perangkat. Pilihan ini cuma berlaku di perangkat
        ini.
      </p>
    </div>
  );
}
