import { EnquiryForm } from "../components/EnquiryForm";
import { Faq, Functions, Hero, HowItWorks, Packages, VenueHelp, WhyUs } from "../components/Sections";
import { Footer, Nav } from "../components/SiteChrome";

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
        <VenueHelp />
        <WhyUs />
        <EnquiryForm />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
