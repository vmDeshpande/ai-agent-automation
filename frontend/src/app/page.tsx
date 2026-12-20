import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingHero } from '@/components/landing/landing-hero';
import { LandingFeatures } from '@/components/landing/landing-features';
import { LandingSections } from '@/components/landing/landing-sections';

export default function HomePage() {
  return (
    <div className="min-h-screen scroll-smooth bg-background text-foreground">
      <LandingNavbar />
      <main>
        <LandingHero />
        <LandingFeatures />
        <LandingSections />
      </main>
    </div>
  );
}
