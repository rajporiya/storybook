import { AppBar, Toolbar, Button, Box, Container, Typography, IconButton, Drawer, List, ListItem, ListItemButton, ListItemText } from '@mui/material';
import { useState } from 'react';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';

const navLinks = [
  { label: 'Our Stories', href: '/stories' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Memory Books', href: '/memory-books' },
  { label: 'Pricing', href: '/pricing' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <AppBar position="sticky" color="transparent" elevation={0} sx={{ backdropFilter: 'blur(8px)', backgroundColor: 'rgba(250,247,242,0.85)' }}>
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ justifyContent: 'space-between' }}>
          <Typography variant="h6" sx={{ fontFamily: 'Fraunces, Georgia, serif', fontWeight: 700, color: '#111827' }}>
            StoryBook
          </Typography>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 3, alignItems: 'center' }}>
            {navLinks.map((l) => (
              <Button key={l.label} color="inherit" href={l.href} sx={{ color: '#111827', textTransform: 'none', fontWeight: 500 }}>
                {l.label}
              </Button>
            ))}
          </Box>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 1.5, alignItems: 'center' }}>
            <Button color="inherit" href="/login" sx={{ color: '#111827', textTransform: 'none' }}>Log In</Button>
            <Button variant="contained" href="/signup" sx={{ backgroundColor: '#475569', textTransform: 'none', '&:hover': { backgroundColor: '#111827' } }}>
              Start For Free
            </Button>
          </Box>
          <IconButton sx={{ display: { xs: 'flex', md: 'none' } }} onClick={() => setOpen(true)}>
            <MenuIcon />
          </IconButton>
        </Toolbar>
      </Container>
      <Drawer anchor="right" open={open} onClose={() => setOpen(false)}>
        <Box sx={{ width: 280, p: 2 }}>
          <IconButton onClick={() => setOpen(false)}><CloseIcon /></IconButton>
          <List>
            {navLinks.map((l) => (
              <ListItem key={l.label} disablePadding>
                <ListItemButton component="a" href={l.href}><ListItemText primary={l.label} /></ListItemButton>
              </ListItem>
            ))}
            <ListItem disablePadding><ListItemButton component="a" href="/login"><ListItemText primary="Log In" /></ListItemButton></ListItem>
            <ListItem disablePadding><ListItemButton component="a" href="/signup"><ListItemText primary="Start For Free" /></ListItemButton></ListItem>
          </List>
        </Box>
      </Drawer>
    </AppBar>
  );
}
