import { createTheme, useMediaQuery } from "@mui/material";
import { useSelector } from "react-redux";
import { selectDarkMode } from "./redux/modules/user/selector";

export const useTheme = () => {
  const dark = useSelector(selectDarkMode);
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");

  const isDark = dark === "dark" || (dark === "follow" && prefersDarkMode);

  const theme = createTheme({
    palette: {
      mode: isDark ? "dark" : "light",
      primary: { main: isDark ? "#ffffff" : "#000000" },
      // Same surfaces as the --content-background / --background CSS vars
      ...(isDark && { background: { default: "#121212", paper: "#1e1e1e" } }),
    },
    components: {
      MuiTab: {
        defaultProps: {
          disableRipple: true,
          focusRipple: false,
          disableFocusRipple: true,
          disableTouchRipple: true,
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: { backgroundColor: "var(--content-background)" },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "unset" } } },
      MuiCheckbox: {
        styleOverrides: { root: { color: "var(--primary) !important" } },
      },
      MuiSkeleton: { styleOverrides: { rectangular: { borderRadius: "6px" } } },
    },
    shape: { borderRadius: 6 },
  });
  return theme;
};
