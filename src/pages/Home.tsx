import { EnquiryForm } from "../components/EnquiryForm";
import { About, Faq, Functions, Gallery, Hero, HowItWorks, Packages, Stories, VenueHelp, WhyUs } from "../components/Sections";
import { Footer, Nav, WhatsAppButton } from "../components/SiteChrome";

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <Functions />
        <HowItWorks />
        <Packages />
        <Gallery />
        <VenueHelp />
        <About />
        <WhyUs />
        <Stories />
        <EnquiryForm />
        <Faq />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
