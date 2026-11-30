import { Box } from '@mui/material';
import { Header } from '../components/Header';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { MyFamilySection } from '../components/MyFamilySection';
import { Testimonials } from '../components/Testimonials';
import { QuestionsSection } from '../components/QuestionsSection';
import { AlbumsSection } from '../components/AlbumsSection';
import { TimelinesSection } from '../components/TimelinesSection';
import { VoiceCapsulesSection } from '../components/VoiceCapsulesSection';
import { OurStoriesSection } from '../components/OurStoriesSection';
import { HeirloomsSection } from '../components/HeirloomsSection';
import { FAQSection } from '../components/FAQSection';
import { FinalCTA } from '../components/FinalCTA';
import { Footer } from '../components/Footer';

export function LandingPage() {
  return (
    <Box>
      <Header />
      <Hero />
      <HowItWorks />
      <MyFamilySection />
      <Testimonials />
      <QuestionsSection />
      <AlbumsSection />
      <TimelinesSection />
      <VoiceCapsulesSection />
      <OurStoriesSection />
      <HeirloomsSection />
      <FAQSection />
      <FinalCTA />
      <Footer />
    </Box>
  );
}
