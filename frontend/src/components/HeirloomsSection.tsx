import { Container, Box, Typography, Grid, Card, CardContent, List, ListItem, ListItemIcon, ListItemText, Chip, Button } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

export function HeirloomsSection() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#fff' }}>
      <Container maxWidth="lg">
        <Chip label="Heirlooms · Print" sx={{ mb: 2, backgroundColor: '#f1f5f9', color: '#475569' }} />
        <Typography variant="h3" sx={{ color: '#111827', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Turn the stories into something you can hold.
        </Typography>
        <Typography sx={{ color: '#475569', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          Design a Memory Book, a canvas or an acrylic print from the photos in your Library, on a laptop or desktop, and it’s printed and posted to your door.
        </Typography>
        <Grid container spacing={3}>
          <Grid item xs={12} md={4}>
            <Card elevation={2} sx={{ height: '100%', borderRadius: 3 }}>
              <CardContent>
                <Typography variant="h5" sx={{ color: '#111827', mb: 1, fontFamily: 'Fraunces, Georgia, serif' }}>Memory Books</Typography>
                <Typography variant="body2" sx={{ color: '#475569', mb: 2 }}>A4 landscape hardcovers you design page by page from your family’s photos and words.</Typography>
                <List dense>
                  {[
                    ['A Chapter', '24 pages', '£44.99'],
                    ['A Story', '36 pages', '£54.99'],
                    ['A Legacy', '48 pages', '£64.99'],
                  ].map(([n, p, price]) => (
                    <ListItem key={n} disableGutters>
                      <ListItemText primary={`${n} ${p}`} secondary={price} />
                    </ListItem>
                  ))}
                </List>
                <Typography variant="caption" sx={{ color: '#475569' }}>Five page layouts, three covers and your own words on the spine. From £44.99 plus delivery</Typography>
                <Button size="small" href="/memory-books" sx={{ mt: 1, color: '#475569', textTransform: 'none' }}>See Memory Books →</Button>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card elevation={2} sx={{ height: '100%', borderRadius: 3 }}>
              <CardContent>
                <Typography variant="h5" sx={{ color: '#111827', mb: 1, fontFamily: 'Fraunces, Georgia, serif' }}>Canvas prints</Typography>
                <Typography variant="body2" sx={{ color: '#475569', mb: 2 }}>Family photos on stretched canvas, from a single picture to a six-photo grid.</Typography>
                <List dense>
                  {['16×36, 20×32 or 24×72 inches, landscape or portrait', '18 layouts, with up to ten photos on the 24×72', 'Ships to UK addresses only for largest size'].map((x) => (
                    <ListItem key={x} disableGutters><ListItemText primary={x} /></ListItem>
                  ))}
                </List>
                <Typography variant="caption" sx={{ color: '#475569' }}>From £99.99 plus delivery</Typography>
                <Button size="small" href="/canvas-prints" sx={{ mt: 1, color: '#475569', textTransform: 'none' }}>See canvas prints →</Button>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card elevation={2} sx={{ height: '100%', borderRadius: 3 }}>
              <CardContent>
                <Typography variant="h5" sx={{ color: '#111827', mb: 1, fontFamily: 'Fraunces, Georgia, serif' }}>Acrylic prints</Typography>
                <Typography variant="body2" sx={{ color: '#475569', mb: 2 }}>A photo printed behind polished acrylic, ready to hang.</Typography>
                <List dense>
                  {['16×24, 24×24 or 24×36 inches, portrait, landscape or square', 'One, two or four photos: Solo, Duo or Grid'].map((x) => (
                    <ListItem key={x} disableGutters><ListItemText primary={x} /></ListItem>
                  ))}
                </List>
                <Typography variant="caption" sx={{ color: '#475569' }}>From £99.99 plus delivery</Typography>
                <Button size="small" href="/acrylic-prints" sx={{ mt: 1, color: '#475569', textTransform: 'none' }}>See acrylic prints →</Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
        <Box sx={{ mt: 4, backgroundColor: '#f8fafc', borderRadius: 3, p: 3 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#111827', mb: 1 }}>Delivery, discounts and rewards</Typography>
          <List dense>
            {[
              'Delivery from £4.99 to 20 countries, including the UK, Ireland, the US, Canada, Australia and New Zealand.',
              'Premium families get 10% off every print.',
              'Family rewards: save memories in the app and earn print discounts, from 10% off at 10 memories to 50% off at 175.',
            ].map((x) => (
              <ListItem key={x} disableGutters>
                <ListItemIcon sx={{ minWidth: 32 }}><CheckIcon color="success" /></ListItemIcon>
                <ListItemText primary={x} />
              </ListItem>
            ))}
          </List>
        </Box>
        <Box sx={{ mt: 3 }}>
          <Button variant="contained" href="/memory-books" sx={{ backgroundColor: '#475569', textTransform: 'none' }}>Explore Memory Books</Button>
        </Box>
      </Container>
    </Box>
  );
}
