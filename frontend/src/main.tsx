import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { router } from './router';
import './index.css';
import './theme.css';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#091747' },
    secondary: { main: '#a66b2e' },
    background: { default: '#fffaf1', paper: '#fffdf8' },
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    h1: { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif', fontWeight: 800 },
    h2: { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif', fontWeight: 800 },
    h3: { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif', fontWeight: 800 },
  },
  shape: { borderRadius: 14 },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RouterProvider router={router} />
    </ThemeProvider>
  </React.StrictMode>,
);
