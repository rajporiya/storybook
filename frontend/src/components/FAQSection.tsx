import { Container, Box, Typography, Accordion, AccordionSummary, AccordionDetails } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

const faqs = [
  { q: 'Who can see our family’s memories?', a: 'Only the people you invite. Nothing goes public unless you choose to publish it on Our Stories.' },
  { q: 'Is it free to start?', a: 'Yes. Free to start, no card needed, with unlimited albums, timelines, capsules and loved ones.' },
  { q: 'What do the app and the website each do?', a: 'The app is great on the go; the website shines on a laptop or desktop for timelines, books and prints.' },
  { q: 'How do people join our family?', a: 'Share one invite link on WhatsApp or by text, or send a personal email invite.' },
  { q: 'What happens to our photos?', a: 'They live in your shared Family Library, with 1GB on Free and 100GB on Premium.' },
];

export function FAQSection() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#f8fafc' }}>
      <Container maxWidth="md">
        <Typography variant="overline" sx={{ color: '#64748b', fontWeight: 700 }}>Before you start.</Typography>
        <Typography variant="h3" sx={{ color: '#111827', mb: 4, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Straight answers on privacy, cost, the app and your photos.
        </Typography>
        {faqs.map((f) => (
          <Accordion key={f.q} sx={{ mb: 1, borderRadius: 2 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography sx={{ fontWeight: 600, color: '#111827' }}>{f.q}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Typography sx={{ color: '#475569' }}>{f.a}</Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </Container>
    </Box>
  );
}
