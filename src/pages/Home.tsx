import { EnquiryForm } from "../components/EnquiryForm";
import { Gallery } from "../components/Gallery";
import { About, CtaBand, Faq, Functions, Hero, HowItWorks, Packages, Ribbon, Services, Stories, VenueHelp, WhyUs } from "../components/Sections";
import { BackToTop, Footer, Intro, Nav, ScrollProgress, WhatsAppButton } from "../components/SiteChrome";

export default function Home() {
  return (
    <>
      <Intro />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      <ScrollProgress />
      <Nav />
      <main id="main" className="overflow-x-clip">
        <Hero />
        <Ribbon />
        <Functions />
        <Services />
        <HowItWorks />
        <Packages />
        <Gallery />
        <WhyUs />
        <Stories />
        <About />
        <VenueHelp />
        <EnquiryForm />
        <CtaBand />
        <Faq />
      </main>
      <Footer />
      <WhatsAppButton />
      <BackToTop />
    </>
  );
}
