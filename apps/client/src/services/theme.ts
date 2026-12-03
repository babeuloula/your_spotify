import { createTheme, useMediaQuery } from "@mui/material";
import { useSelector } from "react-redux";
import { darkPalette, fontText, lightPalette } from "./designTokens";
import { selectDarkMode } from "./redux/modules/user/selector";

/** Whether the dark theme applies (setting, or the system when "follow") */
export const useIsDark = () => {
  const dark = useSelector(selectDarkMode);
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
  return dark === "dark" || (dark === "follow" && prefersDarkMode);
};

export const useTheme = () => {
  const isDark = useIsDark();
  const p = isDark ? darkPalette : lightPalette;

  return createTheme({
    palette: {
      mode: isDark ? "dark" : "light",
      primary: { main: p.accent, contrastText: p.onAccent },
      secondary: { main: p.text },
      error: { main: p.error },
      success: { main: p.success },
      text: {
        primary: p.text,
        secondary: p.textSecondary,
        disabled: p.textDisabled,
      },
      divider: p.border,
      background: { default: p.bg, paper: p.surfaceRaised },
      action: { hover: p.surface, selected: p.accentSubtle },
    },
    typography: {
      fontFamily: fontText,
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 6 },
    components: {
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { minHeight: 36 } },
      },
      MuiTab: {
        defaultProps: {
          disableRipple: true,
          focusRipple: false,
          disableFocusRipple: true,
          disableTouchRipple: true,
        },
        styleOverrides: { root: { textTransform: "none", fontWeight: 600 } },
      },
      MuiTabs: {
        styleOverrides: { root: { backgroundColor: "var(--color-bg)" } },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "unset" } } },
      // Sheets and menus: radius 14 and the only shadow of the system
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 14, boxShadow: "var(--shadow-overlay)" },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: { borderRadius: 14, boxShadow: "var(--shadow-overlay)" },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: { borderRadius: 14, boxShadow: "var(--shadow-overlay)" },
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            "&:not(.MuiBackdrop-invisible)": {
              backgroundColor: "var(--color-scrim)",
            },
          },
        },
      },
      MuiCheckbox: {
        styleOverrides: { root: { color: "var(--color-border-strong)" } },
      },
      MuiSkeleton: {
        styleOverrides: {
          root: { backgroundColor: "var(--color-skeleton)" },
          rectangular: { borderRadius: "2px" },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: p.text,
            color: p.bg,
            fontSize: 13,
            borderRadius: 6,
          },
        },
      },
    },
  });
};
