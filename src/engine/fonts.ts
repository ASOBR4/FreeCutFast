import type { CustomFontRecord } from "../types/editor";

export interface FontOption {
  family: string;
  label: string;
  category: string;
  defaultWeight: number;
  isCustom?: boolean;
}

export const BUILTIN_FONTS: FontOption[] = [
  { family: "Space Grotesk", label: "Space Grotesk", category: "Moderna", defaultWeight: 700 },
  { family: "Plus Jakarta Sans", label: "Plus Jakarta Sans", category: "Moderna", defaultWeight: 700 },
  { family: "DM Sans", label: "DM Sans", category: "Moderna", defaultWeight: 700 },
  { family: "Montserrat", label: "Montserrat", category: "Moderna", defaultWeight: 800 },
  { family: "Poppins", label: "Poppins", category: "Moderna", defaultWeight: 700 },
  { family: "Outfit", label: "Outfit", category: "Geométrica", defaultWeight: 700 },
  { family: "Rubik", label: "Rubik", category: "Geométrica", defaultWeight: 700 },
  { family: "Syne", label: "Syne", category: "Impacto", defaultWeight: 800 },
  { family: "Anton", label: "Anton", category: "Shorts / Impacto", defaultWeight: 400 },
  { family: "Bebas Neue", label: "Bebas Neue", category: "Shorts / Impacto", defaultWeight: 400 },
  { family: "Oswald", label: "Oswald", category: "Condensada", defaultWeight: 700 },
  { family: "Bangers", label: "Bangers", category: "HQ / Divertida", defaultWeight: 400 },
  { family: "Luckiest Guy", label: "Luckiest Guy", category: "HQ / Divertida", defaultWeight: 400 },
  { family: "Righteous", label: "Righteous", category: "Display", defaultWeight: 400 },
  { family: "Permanent Marker", label: "Permanent Marker", category: "Manuscrita", defaultWeight: 400 },
  { family: "Playfair Display", label: "Playfair Display", category: "Editorial", defaultWeight: 700 },
  { family: "Cinzel", label: "Cinzel", category: "Clássica", defaultWeight: 700 },
  { family: "JetBrains Mono", label: "JetBrains Mono", category: "Monoespaçada", defaultWeight: 700 },
];

const loadedFonts = new Set<string>();

export async function registerCustomFont(rec: CustomFontRecord): Promise<FontOption> {
  if (!loadedFonts.has(rec.name)) {
    const face = new FontFace(rec.name, rec.data);
    await face.load();
    document.fonts.add(face);
    loadedFonts.add(rec.name);
  }
  return {
    family: rec.name,
    label: rec.name + " (Personalizada)",
    category: "Personalizada",
    defaultWeight: 700,
    isCustom: true,
  };
}

export function warmBuiltinFonts(): void {
  if (!document.fonts) return;
  for (const f of BUILTIN_FONTS) {
    document.fonts.load(`${f.defaultWeight} 36px "${f.family}"`).catch(() => {});
  }
}

export function sanitizeFontName(fileName: string): string {
  const base = fileName.replace(/\.(ttf|otf|woff2?|eot)$/i, "");
  return base.replace(/[^a-zA-Z0-9À-ÿ _-]+/g, " ").trim().slice(0, 40) || "Fonte Personalizada";
}
