// Couleurs du design system « Graphite », pour ce qui ne lit pas les
// variables CSS (thème MUI, graphiques). Source : styles/tokens.css, à garder
// synchronisé.

export interface DesignPalette {
  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textDisabled: string;
  accent: string;
  onAccent: string;
  accentSubtle: string;
  success: string;
  error: string;
  chartBase: string;
  chart2: string;
  chartGrid: string;
}

export const lightPalette: DesignPalette = {
  bg: "#FFFFFF",
  surface: "#F5F6F6",
  surfaceRaised: "#FFFFFF",
  border: "#E1E4E3",
  borderStrong: "#868C8A",
  text: "#0D0F0E",
  textSecondary: "#545A58",
  textDisabled: "#9AA09E",
  accent: "#0E7A3F",
  onAccent: "#FFFFFF",
  accentSubtle: "#E2F3E8",
  success: "#0E7A3F",
  error: "#C0261C",
  chartBase: "#5F6563",
  chart2: "#8F9593",
  chartGrid: "#ECEEED",
};

export const darkPalette: DesignPalette = {
  bg: "#101112",
  surface: "#191B1C",
  surfaceRaised: "#232627",
  border: "#303435",
  borderStrong: "#686E70",
  text: "#EDEFEF",
  textSecondary: "#A3A9AB",
  textDisabled: "#6B7173",
  accent: "#3DDC84",
  onAccent: "#04210F",
  accentSubtle: "#14301F",
  success: "#3DDC84",
  error: "#FF8A80",
  chartBase: "#A3A9AB",
  chart2: "#5F6567",
  chartGrid: "#26292A",
};

export const fontText = '"IBM Plex Sans", system-ui, sans-serif';
export const fontDisplay = '"Archivo Variable", "Arial Narrow", sans-serif';
