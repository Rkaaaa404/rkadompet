export type ThemeChoice = "auto" | "light" | "dark";

export const THEME_STORAGE_KEY = "dompet-theme";

export function parseThemeChoice(value: unknown): ThemeChoice {
  if (value === "light" || value === "dark") {
    return value;
  }
  return "auto";
}

export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;}}catch(e){}})();`;
