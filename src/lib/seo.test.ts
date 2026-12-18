import { describe, expect, it } from "vitest";
import { cleanUrl, headTags, realPhone, robots, sitemap, structuredData, type SeoInput } from "./seo";

const base: SeoInput = {
  siteUrl: "https://nandan.example",
  name: "Nandan Events",
  description: "Family functions in Kavali.",
  phone: "+91 98765 43210",
  instagramUrl: "https://www.instagram.com/nandan/",
  town: "Kavali",
  region: "SPSR Nellore district",
  postalCode: "524201",
  services: [{ title: "Weddings", text: "Mandapam and more." }],
  faq: [{ q: "How do payments work?", a: "By UPI." }],
  built: "2026-12-18",
};

describe("seo", () => {
  it("cleans the site address", () => {
    expect(cleanUrl("nandan.example/")).toBe("https://nandan.example");
    expect(cleanUrl("")).toBe("");
  });
  it("drops the placeholder phone", () => {
    expect(realPhone("+91 00000 00000")).toBe("");
    expect(realPhone("+91 98765 43210")).toBe("+91 98765 43210");
  });
  it("describes the business, its services and FAQ", () => {
    const [b, f] = structuredData(base) as Record<string, unknown>[];
    expect(b.telephone).toBe("+91 98765 43210");
    expect(b.url).toBe("https://nandan.example");
    expect(JSON.stringify(b)).toContain("Weddings in Kavali");
    expect(f["@type"]).toBe("FAQPage");
  });
  it("writes canonical, sitemap and robots only with a site address", () => {
    expect(headTags(base)).toContain('rel="canonical" href="https://nandan.example/"');
    expect(sitemap(base)).toContain("<loc>https://nandan.example/</loc>");
    expect(robots(base)).toContain("Sitemap: https://nandan.example/sitemap.xml");
    const none = { ...base, siteUrl: "" };
    expect(headTags(none)).not.toContain("canonical");
    expect(sitemap(none)).toBe("");
    expect(robots(none)).not.toContain("Sitemap");
  });
  it("keeps script blocks safe", () => {
    expect(headTags({ ...base, description: "</script><b>" })).not.toContain("</script><b>");
  });
});
