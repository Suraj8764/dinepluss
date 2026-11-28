import type { RestaurantSettingsDTO } from "@/types/platform";

export interface ThemePresetDefinition {
  id: RestaurantSettingsDTO["themePreset"];
  name: string;
  tag: string;
  description: string;
  primaryColor: string;
  surfaceColor: string;
  botanicalColor: string;
  inkColor: string;
  isDarkDefault: boolean;
  swatches: [string, string, string, string];
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: "veloute-ivory",
    name: "Velouté Ivory",
    tag: "Active",
    description:
      "French Michelin aesthetic, heavy linen warmth, deep terracotta highlights.",
    primaryColor: "#C24B18",
    surfaceColor: "#FFF9ED",
    botanicalColor: "#346247",
    inkColor: "#1D1B15",
    isDarkDefault: false,
    swatches: ["#FFF9ED", "#A03400", "#346247", "#1D1B15"],
  },
  {
    id: "noir-charcoal",
    name: "Noir Charcoal",
    tag: "Steakhouse",
    description:
      "Dark slate luxury, candle-lit contrast, amber spirit & gold brass accents.",
    primaryColor: "#E2632B",
    surfaceColor: "#121110",
    botanicalColor: "#4ADE80",
    inkColor: "#F5F0E6",
    isDarkDefault: true,
    swatches: ["#181614", "#D4AF37", "#8E3A20", "#F4EDE2"],
  },
  {
    id: "tuscan-clay",
    name: "Tuscan Clay",
    tag: "Trattoria",
    description:
      "Sun-baked sienna, rosemary garden green, tactile parchment cards.",
    primaryColor: "#BD4B2A",
    surfaceColor: "#FAF3EC",
    botanicalColor: "#526B4E",
    inkColor: "#2C241E",
    isDarkDefault: false,
    swatches: ["#FAF3EC", "#BD4B2A", "#526B4E", "#2C241E"],
  },
  {
    id: "kyoto-minimal",
    name: "Kyoto Minimal",
    tag: "Kaiseki",
    description:
      "Subtle hinoki cedar tints, sumi ink strokes, ultra-spacious rhythm.",
    primaryColor: "#9E8160",
    surfaceColor: "#F8F7F4",
    botanicalColor: "#3F5E4D",
    inkColor: "#111111",
    isDarkDefault: false,
    swatches: ["#F8F7F4", "#111111", "#9E8160", "#FFFFFF"],
  },
];

export function computeThemeStyleVars(
  settings: Partial<RestaurantSettingsDTO> | null | undefined,
  darkModeOverride?: boolean
): Record<string, string> {
  const isDark =
    typeof darkModeOverride === "boolean"
      ? darkModeOverride
      : Boolean(settings?.defaultDarkMode);

  const headingFont =
    settings?.fontPairing === "grotesk-inter"
      ? "var(--font-inter), sans-serif"
      : settings?.fontPairing === "cinzel-outfit"
      ? "var(--font-cinzel), serif"
      : "var(--font-playfair), serif";

  const bodyFont =
    settings?.fontPairing === "grotesk-inter"
      ? "var(--font-inter), sans-serif"
      : "var(--font-jakarta), sans-serif";

  if (isDark) {
    // Nocturne Reserve Dark Mode Palette
    return {
      "--stitch-surface": "#141312",
      "--stitch-surface-dim": "#141312",
      "--stitch-surface-bright": "#3b3937",
      "--stitch-surface-container-lowest": "#0f0e0d",
      "--stitch-surface-container-low": "#1d1b1a",
      "--stitch-surface-container": "#211f1e",
      "--stitch-surface-container-high": "#2b2a28",
      "--stitch-surface-container-highest": "#363433",
      "--stitch-surface-variant": "#363433",
      "--stitch-background": "#141312",
      "--stitch-on-background": "#e6e1df",
      "--stitch-on-surface": "#e6e1df",
      "--stitch-on-surface-variant": "#e1bfb4",
      "--stitch-inverse-surface": "#e6e1df",
      "--stitch-inverse-on-surface": "#32302f",
      "--stitch-outline": "#a88a80",
      "--stitch-outline-variant": "#594139",
      "--stitch-surface-tint": "#ffb59b",
      "--stitch-primary": "#ffb59b",
      "--stitch-on-primary": "#5b1a00",
      "--stitch-primary-container": "#c94a12",
      "--stitch-on-primary-container": "#fffaf9",
      "--stitch-inverse-primary": "#a93800",
      "--stitch-primary-fixed": "#ffdbcf",
      "--stitch-primary-fixed-dim": "#ffb59b",
      "--stitch-on-primary-fixed": "#380d00",
      "--stitch-on-primary-fixed-variant": "#812800",
      "--stitch-secondary": "#f9bc60",
      "--stitch-on-secondary": "#442b00",
      "--stitch-secondary-container": "#8b5c00",
      "--stitch-on-secondary-container": "#ffdfb7",
      "--stitch-secondary-fixed": "#ffddb2",
      "--stitch-secondary-fixed-dim": "#f9bc60",
      "--stitch-on-secondary-fixed": "#291800",
      "--stitch-on-secondary-fixed-variant": "#624000",
      "--stitch-tertiary": "#a69d93",
      "--stitch-on-tertiary": "#00391f",
      "--stitch-tertiary-container": "#008551",
      "--stitch-on-tertiary-container": "#f1fff2",
      "--stitch-tertiary-fixed": "#302b27",
      "--stitch-tertiary-fixed-dim": "#51df96",
      "--stitch-on-tertiary-fixed": "#e6e1df",
      "--stitch-on-tertiary-fixed-variant": "#e1bfb4",
      "--stitch-error": "#ffb4ab",
      "--stitch-on-error": "#690005",
      "--stitch-error-container": "#93000a",
      "--stitch-on-error-container": "#ffdad6",
      "--font-heading": headingFont,
      "--font-sans": bodyFont,
      "--font-label": bodyFont,
    };
  }

  const isDefaultVeloute =
    !settings?.themePreset || settings.themePreset === "veloute-ivory";

  const surfaceBase =
    !settings?.surfaceColor ||
    (isDefaultVeloute && settings.surfaceColor.toUpperCase() === "#FFF9ED")
      ? "#fcf9f4"
      : settings.surfaceColor;

  const primaryContainer = settings?.primaryColor || "#c94a12";
  const primaryBase =
    isDefaultVeloute &&
    (!settings?.primaryColor || settings.primaryColor.toUpperCase() === "#C24B18")
      ? "#a43600"
      : primaryContainer;

  const cardColor =
    settings?.cardFinish === "subtle-cream"
      ? "#FAF7F0"
      : settings?.cardFinish === "warm-clay"
      ? "#F5EDE4"
      : "#ffffff";

  // Lumière Reserve Light Mode Palette
  return {
    "--stitch-surface": surfaceBase,
    "--stitch-surface-dim": "#dcdad5",
    "--stitch-surface-bright": surfaceBase,
    "--stitch-surface-container-lowest": cardColor,
    "--stitch-surface-container-low": "#f6f3ee",
    "--stitch-surface-container": "#f0ede9",
    "--stitch-surface-container-high": "#ebe8e3",
    "--stitch-surface-container-highest": "#e5e2dd",
    "--stitch-surface-variant": "#e5e2dd",
    "--stitch-background": surfaceBase,
    "--stitch-on-background": "#1c1c19",
    "--stitch-on-surface": "#1c1c19",
    "--stitch-on-surface-variant": "#594139",
    "--stitch-inverse-surface": "#31302d",
    "--stitch-inverse-on-surface": "#f3f0eb",
    "--stitch-outline": "#8d7168",
    "--stitch-outline-variant": "#e1bfb4",
    "--stitch-surface-tint": "#a93800",
    "--stitch-primary": primaryBase,
    "--stitch-on-primary": "#ffffff",
    "--stitch-primary-container": primaryContainer,
    "--stitch-on-primary-container": "#fffaf9",
    "--stitch-inverse-primary": "#ffb59b",
    "--stitch-primary-fixed": "#ffdbcf",
    "--stitch-primary-fixed-dim": "#ffb59b",
    "--stitch-on-primary-fixed": "#380d00",
    "--stitch-on-primary-fixed-variant": "#812800",
    "--stitch-secondary": "#765a1a",
    "--stitch-on-secondary": "#ffffff",
    "--stitch-secondary-container": "#fed88b",
    "--stitch-on-secondary-container": "#795d1c",
    "--stitch-secondary-fixed": "#ffdea0",
    "--stitch-secondary-fixed-dim": "#e7c277",
    "--stitch-on-secondary-fixed": "#261a00",
    "--stitch-on-secondary-fixed-variant": "#5c4301",
    "--stitch-tertiary": "#615a54",
    "--stitch-on-tertiary": "#ffffff",
    "--stitch-tertiary-container": "#7a736c",
    "--stitch-on-tertiary-container": "#fffaff",
    "--stitch-tertiary-fixed": "#ebe1d8",
    "--stitch-tertiary-fixed-dim": "#cfc5bc",
    "--stitch-on-tertiary-fixed": "#1f1b15",
    "--stitch-on-tertiary-fixed-variant": "#4c463f",
    "--stitch-error": "#ba1a1a",
    "--stitch-on-error": "#ffffff",
    "--stitch-error-container": "#ffdad6",
    "--stitch-on-error-container": "#93000a",
    "--font-heading": headingFont,
    "--font-sans": bodyFont,
    "--font-label": bodyFont,
  };
}
