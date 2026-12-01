import { useState } from "react";
import { EnquiryForm } from "../components/EnquiryForm";
import { Faq, Functions, Halls, Hero, HowItWorks, Packages, WhyUs } from "../components/Sections";
import { Footer, Nav } from "../components/SiteChrome";

export default function Home() {
  const [needs, setNeeds] = useState("");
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
        <Halls onPick={(h) => setNeeds(`Hall: ${h}\n`)} />
        <WhyUs />
        <EnquiryForm needs={needs} setNeeds={setNeeds} />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
