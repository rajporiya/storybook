import './landing.css';
import { Header, Footer } from './Chrome';
import { Hero } from './Hero';
import {
  Trust,
  HowItWorks,
  MyFamily,
  Reviews,
  Questions,
  Albums,
  Timelines,
  Voices,
  Stories,
  Heirlooms,
  FAQ,
  FinalCTA,
} from './Sections';
import { usePaused } from './ui';

export function LandingPage() {
  const paused = usePaused();

  return (
    <div className={`anc-page${paused ? ' anc-paused' : ''}`}>
      <div className="anc-glows" aria-hidden="true">
        <div className="anc-glow-top" />
        <div className="anc-glow-bottom" />
      </div>
      <Header />
      <main>
        <Hero />
        <Trust />
        <HowItWorks />
        <MyFamily />
        <Reviews />
        <Questions />
        <Albums />
        <Timelines />
        <Voices />
        <Stories />
        <Heirlooms />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
