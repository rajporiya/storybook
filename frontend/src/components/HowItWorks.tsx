import { useState } from 'react';
import { Container, Box, Typography, Tabs, Tab, Grid, Card, CardContent, CardMedia, List, ListItem, ListItemIcon, ListItemText } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

const tabs = [
  { id: 'my-family', label: 'My Family', title: 'Share it with the people who were there.', desc: 'My Family is your family’s private space. Everyone you invite can share memories, photos and voice notes, and nobody else can get in.' },
  { id: 'questions', label: 'Questions', title: 'Not sure where to start? Send them a question.', desc: 'Pick one of 46 ready-made questions and send it to Mum, Grandad or anyone in the family. They answer in their own words, and it lands in My Family.' },
  { id: 'albums', label: 'Albums and Library', title: 'Photos with the story still attached.', desc: 'Gather the photos from one chapter of life into an album, then let the family add what a picture can’t say.' },
  { id: 'timelines', label: 'Timelines and Loved Ones', title: 'Put a life in order.', desc: 'Give each moment a date and see a life laid out from start to finish. Then give everyone who shaped your family a page of their own.' },
  { id: 'voices', label: 'Voice notes', title: 'Keep what a photo can’t.', desc: 'A photo shows you what someone looked like. A voice note keeps how they sounded.' },
  { id: 'capsules', label: 'Capsules', title: 'Sealed until the day you choose.', desc: 'Fill a capsule with photos, videos, a letter and voice notes, tag the loved ones it’s for and pick the day it opens.' },
  { id: 'stories', label: 'Our Stories', title: 'Real stories from real families.', desc: 'Our Stories is the public side. Anyone can read it free, without an account.' },
  { id: 'heirlooms', label: 'Memory Books and prints', title: 'Turn the stories into something you can hold.', desc: 'Design a Memory Book, a canvas or an acrylic print from the photos in your Library.' },
];

export function HowItWorks() {
  const [value, setValue] = useState(0);
  const t = tabs[value];
  return (
    <Box id="how" sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#fff' }}>
      <Container maxWidth="lg">
        <Typography variant="overline" sx={{ color: '#8b6f47', fontWeight: 700 }}>How it works</Typography>
        <Typography variant="h3" sx={{ color: '#2b2014', mb: 1, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Everything you can keep, share and print.
        </Typography>
        <Typography sx={{ color: '#5a4630', mb: 4, maxWidth: 720 }}>
          A private space for the people you invite, a public feed for the stories you choose to share, and prints made from your family’s photos. Pick one to see how it works.
        </Typography>
        <Tabs value={value} onChange={(_, v) => setValue(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 4, borderBottom: 1, borderColor: 'divider' }}>
          {tabs.map((t, i) => <Tab key={t.id} label={t.label} />)}
        </Tabs>
        <Grid container spacing={4} alignItems="center">
          <Grid item xs={12} md={6}>
            <Typography variant="h4" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>{t.title}</Typography>
            <Typography sx={{ color: '#5a4630', mb: 3, lineHeight: 1.7 }}>{t.desc}</Typography>
            <List>
              {['Private to the family you invite', 'Unlimited albums, timelines, capsules and loved ones', 'Works on iPhone, Android and the web'].map((x) => (
                <ListItem key={x} disableGutters>
                  <ListItemIcon sx={{ minWidth: 32 }}><CheckIcon color="success" /></ListItemIcon>
                  <ListItemText primary={x} />
                </ListItem>
              ))}
            </List>
          </Grid>
          <Grid item xs={12} md={6}>
            <Card elevation={3} sx={{ borderRadius: 3, overflow: 'hidden' }}>
              <CardMedia component="img" height="320" image="https://picsum.photos/seed/storybook/800/500" alt={t.label} />
              <CardContent>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{t.label}</Typography>
                <Typography variant="body2" color="text.secondary">A preview of this feature in StoryBook.</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
