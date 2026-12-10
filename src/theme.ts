import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    mode: "light",
    background: {
      default: "#f6f4ef",
      paper: "#fdfcfa",
    },
    primary: {
      main: "#4f8a78",
      light: "#e7efe9",
      dark: "#3a6657",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#b08642",
      dark: "#946f32",
      contrastText: "#ffffff",
    },
    text: {
      primary: "#2b2820",
      secondary: "#8d8678",
    },
    divider: "rgba(43, 40, 32, 0.09)",
    warning: {
      main: "#9a6a12",
    },
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    button: {
      fontWeight: 700,
      textTransform: "none",
      letterSpacing: "-0.005em",
    },
    h1: {
      letterSpacing: "-0.02em",
      fontWeight: 750,
    },
    h2: {
      letterSpacing: "-0.015em",
      fontWeight: 750,
    },
    h3: {
      letterSpacing: "-0.02em",
      fontWeight: 750,
    },
    h4: {
      letterSpacing: "-0.015em",
      fontWeight: 750,
    },
    h6: {
      letterSpacing: "-0.01em",
      fontWeight: 700,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: "#f6f4ef",
          color: "#2b2820",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          borderRadius: 12,
        },
        outlined: {
          borderColor: "rgba(43, 40, 32, 0.09)",
          boxShadow: "0 1px 2px rgba(43, 40, 32, 0.04), 0 4px 12px rgba(43, 40, 32, 0.03)",
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          borderRadius: 12,
          borderColor: "rgba(43, 40, 32, 0.09)",
          boxShadow: "0 1px 2px rgba(43, 40, 32, 0.04), 0 4px 12px rgba(43, 40, 32, 0.03)",
          transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease, border-color 180ms ease",
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          minHeight: 38,
          borderRadius: 12,
          paddingInline: 16,
          transition: "background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease",
          "&:focus-visible": {
            outline: "2px solid #4f8a78",
            outlineOffset: 2,
          },
        },
        contained: {
          "&.MuiButton-colorSecondary": {
            color: "#ffffff",
          },
        },
        outlined: {
          borderColor: "rgba(43, 40, 32, 0.14)",
          "&:hover": {
            borderColor: "rgba(43, 40, 32, 0.24)",
            backgroundColor: "rgba(43, 40, 32, 0.03)",
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: "#ffffff",
          transition: "box-shadow 150ms ease, border-color 150ms ease",
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(43, 40, 32, 0.14)",
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(43, 40, 32, 0.28)",
          },
          "&.Mui-focused": {
            boxShadow: "0 0 0 3px rgba(79, 138, 120, 0.14)",
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: "#4f8a78",
            borderWidth: 1.5,
          },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
  },
});
