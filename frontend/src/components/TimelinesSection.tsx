import { Container, Box, Typography, Grid, Card, CardContent, List, ListItem, ListItemIcon, ListItemText, Chip } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

const moments = [
  { date: 'March 2010', img: 'https://picsum.photos/seed/snow/200/200', caption: 'She still says she won the snowball fight' },
  { date: 'July 2010', img: 'https://picsum.photos/seed/outdoor/200/200', caption: 'Me, pretending I was too cool to smile' },
  { date: 'May 2011', img: 'https://picsum.photos/seed/family/200/200', caption: 'Me and my mum · The woman behind everything' },
  { date: 'May 2013', img: 'https://picsum.photos/seed/garden/200/200', caption: 'Me and my sister in the garden · Mum’s favourite photo of us' },
];

const chapters = ['Early years “Where were they born?”', 'Important moments “What made them proud?”', 'Special memories “Which memory still makes you smile?”', 'Who they are “What little habits or phrases made them feel like them?”'];

export function TimelinesSection() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#fbf6ec' }}>
      <Container maxWidth="lg">
        <Chip label="Timelines and Loved Ones" sx={{ mb: 2, backgroundColor: '#e8ddc8', color: '#5a4630' }} />
        <Typography variant="h3" sx={{ color: '#2b2014', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Put a life in order.
        </Typography>
        <Typography sx={{ color: '#5a4630', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          Give each moment a date and see a life laid out from start to finish. Then give everyone who shaped your family a page of their own.
        </Typography>
        <Grid container spacing={2} sx={{ mb: 4 }}>
          {moments.map((m, i) => (
            <Grid item xs={12} sm={6} md={3} key={m.date}>
              <Card elevation={2} sx={{ borderRadius: 2, overflow: 'hidden' }}>
                <img src={m.img} alt={m.caption} style={{ width: '100%', height: 140, objectFit: 'cover' }} />
                <CardContent>
                  <Typography variant="caption" sx={{ color: '#8b6f47', fontWeight: 700 }}>{i + 1}. {m.date}</Typography>
                  <Typography variant="body2" sx={{ color: '#2b2014' }}>{m.caption}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
        <Typography variant="body2" sx={{ color: '#5a4630', mb: 4 }}>Dante’s family photos, now in date order.</Typography>
        <Grid container spacing={4}>
          <Grid item xs={12} md={6}>
            <Typography variant="h5" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>What timelines do</Typography>
            <List>
              {['Moments with dates. Each one has a title, a date and a photo or video.', 'A PDF to keep. Download the whole timeline as a PDF.', 'Unlimited on every plan. In the app, or on the website on a laptop or desktop.'].map((x) => (
                <ListItem key={x} disableGutters>
                  <ListItemIcon sx={{ minWidth: 32 }}><CheckIcon color="success" /></ListItemIcon>
                  <ListItemText primary={x} />
                </ListItem>
              ))}
            </List>
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="h5" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>A page for everyone who shaped you.</Typography>
            <Typography sx={{ color: '#5a4630', mb: 2, lineHeight: 1.7 }}>
              Add their photo, how they’re related and their dates, then tell their life story in four chapters, each with a photo and gentle questions to start you off.
            </Typography>
            <Grid container spacing={1}>
              {chapters.map((c, i) => (
                <Grid item xs={12} sm={6} key={c}>
                  <Card variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#2b2014' }}>{i + 1}. {c.split('“')[0]}</Typography>
                    <Typography variant="caption" color="text.secondary">{c.includes('“') ? c.split('“')[1].replace('”', '') : ''}</Typography>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
