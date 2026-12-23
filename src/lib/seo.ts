/**
 * Search-engine tags built at build time (see vite.config.ts): canonical address, structured data
 * for Google (local business, services and FAQ), sitemap.xml and robots.txt. Pure: no env, no DOM.
 */
export interface SeoInput {
  /** Public address of the site, like https://example.in, without a trailing slash. Empty skips absolute links. */
  siteUrl: string;
  name: string;
  description: string;
  phone: string;
  /** Contact email, optional. */
  email?: string;
  instagramUrl: string;
  town: string;
  region: string;
  postalCode: string;
  services: { title: string; text: string }[];
  faq: { q: string; a: string }[];
  /** Date of this build, YYYY-MM-DD, for the sitemap. */
  built: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** JSON that is safe inside a <script> block. */
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, "\\u003c");

export const cleanUrl = (u: string) => {
  const t = (u || "").trim().replace(/\/+$/, "");
  if (!t) return "";
  return /^https?:\/\//.test(t) ? t : `https://${t}`;
};

/** A real phone number only: the template placeholder of zeros is left out. */
export const realPhone = (p: string) => (p && /[1-9]/.test(p.replace(/^\+91/, "")) ? p.trim() : "");

export function structuredData(i: SeoInput) {
  const url = i.siteUrl || undefined;
  const business = {
    "@context": "https://schema.org",
    "@type": ["EventPlanner", "LocalBusiness"],
    "@id": url ? `${url}/#business` : undefined,
    name: i.name,
    description: i.description,
    url,
    logo: url ? `${url}/icon-512.png` : undefined,
    image: url ? `${url}/og.png` : undefined,
    telephone: realPhone(i.phone) || undefined,
    email: i.email || undefined,
    sameAs: i.instagramUrl ? [i.instagramUrl] : undefined,
    slogan: "Your Celebration, Our Responsibility.",
    priceRange: "₹₹",
    areaServed: [
      { "@type": "City", name: i.town },
      { "@type": "AdministrativeArea", name: i.region },
      { "@type": "State", name: "Andhra Pradesh" },
    ],
    address: { "@type": "PostalAddress", addressLocality: i.town, addressRegion: "Andhra Pradesh", postalCode: i.postalCode, addressCountry: "IN" },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "09:00",
        closes: "21:00",
      },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Function planning",
      itemListElement: i.services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: `${s.title} in ${i.town}`, description: s.text } })),
    },
  };
  const faq = i.faq.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: i.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }
    : null;
  return [business, faq].filter(Boolean);
}

/** Tags that go into <head>. */
export function headTags(i: SeoInput): string {
  const out: string[] = [];
  if (i.siteUrl) {
    out.push(`<link rel="canonical" href="${esc(i.siteUrl)}/" />`);
    out.push(`<meta property="og:url" content="${esc(i.siteUrl)}/" />`);
    out.push(`<meta property="og:image" content="${esc(i.siteUrl)}/og.png" />`);
    out.push(`<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`);
    out.push(`<meta name="twitter:image" content="${esc(i.siteUrl)}/og.png" />`);
  }
  out.push(`<meta property="og:site_name" content="${esc(i.name)}" />`);
  for (const d of structuredData(i)) out.push(`<script type="application/ld+json">\n${json(d)}\n</script>`);
  return out.join("\n    ");
}

/** Only the public home page is listed; private tracking links stay out. */
export function sitemap(i: SeoInput): string {
  if (!i.siteUrl) return "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${esc(i.siteUrl)}/</loc>
    <lastmod>${i.built}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
}

export function robots(i: SeoInput): string {
  return ["User-agent: *", "Allow: /", "Disallow: /track/", "Disallow: /job/", "Disallow: /t", "Disallow: /api/", ...(i.siteUrl ? ["", `Sitemap: ${i.siteUrl}/sitemap.xml`] : []), ""].join("\n");
}
