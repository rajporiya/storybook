import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { router } from './router';
import './index.css';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#5a4630' },
    secondary: { main: '#8b6f47' },
    background: { default: '#faf7f2', paper: '#ffffff' },
  },
  typography: {
    fontFamily: 'Inter, system-ui, sans-serif',
    h1: { fontFamily: 'Fraunces, Georgia, serif' },
    h2: { fontFamily: 'Fraunces, Georgia, serif' },
    h3: { fontFamily: 'Fraunces, Georgia, serif' },
  },
  shape: { borderRadius: 12 },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RouterProvider router={router} />
    </ThemeProvider>
  </React.StrictMode>,
);
