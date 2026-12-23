import { useRef } from 'react'
import { Header } from './components/Header'
import { HackathonRibbon } from './components/HackathonRibbon'
import { SiteFooter } from './components/SiteFooter'
import { Hero } from './sections/Hero'
import { AboutSection } from './sections/AboutSection'
import { WorkSection } from './sections/WorkSection'
import { LabSection } from './sections/LabSection'
import { PathSection } from './sections/PathSection'
import { RecognitionSection } from './sections/RecognitionSection'
import { SkillsSection } from './sections/SkillsSection'
import { CertificationsSection } from './sections/CertificationsSection'
import { TestimonialsSection } from './sections/TestimonialsSection'
import { ContactSection } from './sections/ContactSection'
import { KoiPondSection } from './pond/KoiPondSection'
import { useSeo } from './hooks/useSeo'
import { seo } from './data/seo'

/** Single-page sumi-e portfolio: hero → about → work → pond → education →
 *  skills → certifications → award ribbon → projects → recognition →
 *  testimonials → contact.
 *  After the pond, sections alternate plain / tinted — keep it that way when
 *  adding one (the tint is the `section--alt` class). */
export function Portfolio() {
  const headerRef = useRef<HTMLElement>(null)
  useSeo(seo.home)
  return (
    <>
      <Header ref={headerRef} />
      <main id="top">
        <Hero />
        <AboutSection />
        <WorkSection />
        <KoiPondSection headerRef={headerRef} />
        <PathSection />
        <SkillsSection />
        <CertificationsSection />
        <HackathonRibbon />
        <LabSection />
        <RecognitionSection />
        <TestimonialsSection />
        <ContactSection />
      </main>
      <SiteFooter />
    </>
  )
}
