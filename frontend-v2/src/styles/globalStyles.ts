import type { Theme } from '@mui/material/styles';

/**
 * Generates a GlobalStyles-compatible object for MUI's <GlobalStyles />.
 * Import as:
 *   <GlobalStyles styles={globalStyles(theme)} />
 */
export const globalStyles = (theme: Theme) => ({
  '*, *::before, *::after': {
    boxSizing: 'border-box',
  },
  html: {
    WebkitFontSmoothing: 'antialiased',
    MozOsxFontSmoothing: 'grayscale',
    scrollBehavior: 'smooth',
  },
  body: {
    margin: 0,
    padding: 0,
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.primary,
    fontFamily: theme.typography.fontFamily,
    minHeight: '100vh',
  },
  '#root': {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100vh',
  },
  a: {
    color: theme.palette.primary.main,
    textDecoration: 'none',
    '&:hover': {
      textDecoration: 'underline',
    },
  },
  ':focus-visible': {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: '2px',
  },
  '::selection': {
    backgroundColor: theme.palette.primary.light,
    color: theme.palette.primary.contrastText,
  },
});
