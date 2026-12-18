/**
 * Site copy and business details. Edit the words here; the design picks them up.
 * Contact details can also be set from Vercel environment variables without a code edit.
 */
/** Empty when this file is read at build time by vite.config.ts, where import.meta.env does not exist. */
const env: Record<string, string | undefined> = (import.meta as { env?: Record<string, string | undefined> }).env || {};

export const BUSINESS = {
  name: (env.VITE_BUSINESS_NAME as string) || "Nandan Events",
  short: "Nandan Events",
  tagline: "Your Celebration, Our Responsibility.",
  /** WhatsApp number with country code, digits only. */
  whatsapp: (env.VITE_WHATSAPP as string) || "916301727020",
  phoneDisplay: (env.VITE_PHONE_DISPLAY as string) || "+91 63017 27020",
  town: "Kavali",
  region: "SPSR Nellore district",
  address: ["Kavali, SPSR Nellore district", "Andhra Pradesh 524201"],
  hours: "9 am to 9 pm, every day",
  deskUrl: (env.VITE_DESK_URL as string) || "",
  /** Instagram handle without the @. Empty hides every Instagram link. */
  instagram: ((env.VITE_INSTAGRAM as string) || "nandanevents").trim().replace(/^@/, ""),
};

export const instagramUrl = (handle = BUSINESS.instagram) => (handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : "");
export const whatsappUrl = (text?: string) => `https://wa.me/${BUSINESS.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** Words that take turns in the opening headline. */
export const HERO_WORDS = ["Weddings", "Engagements", "Birthdays", "Seemantham", "Housewarmings", "Receptions"];

/** The moving ribbon under the opening section. */
export const RIBBON = ["Wedding decor", "Bridal makeup", "Mehendi", "Photography", "Videography", "DJ and sound", "Catering", "Kalyana mandapams", "Lighting", "Haldi and sangeet"];

/** Who we are, shown in the About section. Edit freely. */
export const ABOUT = {
  title: "A Kavali team that stays with you, start to finish",
  paras: [
    "Nandan Events is a family event team from Kavali. We started because families here were running between hall managers, decorators, photographers and caterers, with no one person responsible for the whole day.",
    "Now one team does that work for you. We check halls and vendors, put every service and amount in writing, and one of us stays from setup until the last guest leaves.",
  ],
  points: ["Based in Kavali, serving all of Nellore district", "Written quote before any advance", "Checked local vendors, with a backup for each"],
};

/** Where a visitor heard about us. Stored with each enquiry so we can see which marketing works. */
export const SOURCES = ["Instagram", "WhatsApp", "Friend or family", "Google", "Saw one of our functions", "Other"] as const;

/**
 * Photos of our functions. Put each file in public/gallery/ and list it here, best first, like
 *   { src: "/gallery/reddy-wedding-mandapam.jpg", alt: "Gold and white mandapam at a Kavali wedding", caption: "Wedding, Kavali" },
 * Once there is at least one photo, the gallery shows these photos (with a full-screen viewer)
 * in place of the "Looks we create" cards.
 */
export const GALLERY: { src: string; alt: string; caption?: string }[] = [];

/**
 * What families said about us, in their words and with their permission.
 * The reviews section stays hidden until there is at least one.
 */
export const STORIES: { quote: string; name: string; fn: string }[] = [];

export type IconKey = "ring" | "heart" | "cake" | "bloom" | "cradle" | "house" | "lamp";

export const FUNCTIONS: { title: string; icon: IconKey; text: string }[] = [
  { title: "Weddings", icon: "ring", text: "Mandapam, decoration, photo and video, food, makeup and a programme for every function, from haldi to reception." },
  { title: "Engagements", icon: "heart", text: "Stage, ring ceremony setup, photography, seating and a coordinator for the whole function." },
  { title: "Birthdays", icon: "cake", text: "Theme decoration, balloon work, cake table, games, anchor, photography and sound." },
  { title: "Seemantham", icon: "bloom", text: "Seemantham and baby shower decoration, seating, photos and games for the guests." },
  { title: "Naming ceremonies", icon: "cradle", text: "Cradle decoration, flower backdrop, photography and sound." },
  { title: "Housewarmings", icon: "house", text: "Entrance and pooja decoration, tent and chairs, catering and photography." },
  { title: "Anniversaries", icon: "lamp", text: "Stage and theme decoration, photo and video, lighting and music." },
];

/** Services we bring under one roof. */
export const SERVICES: { title: string; text: string; icon: "decor" | "makeup" | "mehendi" | "photo" | "dj" | "food" | "hall" | "light" }[] = [
  { title: "Decor", icon: "decor", text: "Mandapam, stage, entrance, flowers and theme decoration." },
  { title: "Bridal makeup", icon: "makeup", text: "Makeup and hair for the bride, groom and family." },
  { title: "Mehendi", icon: "mehendi", text: "Bridal and guest mehendi by experienced artists." },
  { title: "Photo and video", icon: "photo", text: "Candid photos, traditional video, albums and reels." },
  { title: "DJ and sound", icon: "dj", text: "DJ, sound system, mics and sangeet music." },
  { title: "Catering", icon: "food", text: "Menus planned with you, served and supervised." },
  { title: "Halls", icon: "hall", text: "Kalyana mandapams and function halls, checked and booked." },
  { title: "Lighting and tent", icon: "light", text: "Lighting, tent, chairs and power backup." },
];

export const STEPS = [
  { title: "Tell us your plan", text: "Date, guests, area and what you need. A ten-minute call or a WhatsApp message is enough." },
  { title: "We check halls and vendors", text: "We confirm which halls and vendors are free on your date and bring you the options." },
  { title: "Written agreement", text: "Every service and amount listed, with a clear payment schedule, sent to you as a PDF." },
  { title: "We run the day", text: "One of us stays from setup to handover, so your family can stay with the guests." },
];

export const PACKAGES = [
  {
    name: "Essential",
    for: "Birthdays, naming ceremonies and small functions",
    items: ["Decoration for the main stage or backdrop", "Photography", "Sound system and mic", "Setup and cleanup"],
    featured: false,
  },
  {
    name: "Complete",
    for: "Housewarmings, engagements and anniversaries",
    items: ["Everything in Essential", "Hall booking and coordination", "Catering arranged and supervised", "Tent, chairs and lighting", "One coordinator with you all day"],
    featured: true,
  },
  {
    name: "Wedding",
    for: "One and two-day weddings",
    items: ["Everything in Complete", "Mandapam and stage decoration", "Photo, video, makeup and mehendi", "Programme for haldi, muhurtham, reception", "Two coordinators on site"],
    featured: false,
  },
];

/**
 * Looks we can create, shown in the gallery until real photos are added to GALLERY.
 * Each one opens to show what it includes.
 */
export const LOOKS: { title: string; fn: string; tone: "gold" | "rose" | "ivory" | "marigold" | "emerald" | "night"; motif: "mandapam" | "garland" | "lotus" | "balloons" | "diya" | "cradle"; text: string; includes: string[] }[] = [
  { title: "Gold and ivory mandapam", fn: "Wedding", tone: "gold", motif: "mandapam", text: "A classic temple-style mandapam in gold and ivory, with fresh flower drapes and warm lighting for the muhurtham.", includes: ["Mandapam and stage", "Fresh flower drapes", "Entrance arch", "Warm stage lighting"] },
  { title: "Marigold haldi morning", fn: "Haldi", tone: "marigold", motif: "garland", text: "Bright marigold strings, yellow drapes and a floor seating corner, made for colourful haldi photos.", includes: ["Marigold backdrop", "Floor seating", "Haldi bowls and props", "Photo corner"] },
  { title: "Rose pastel engagement", fn: "Engagement", tone: "rose", motif: "lotus", text: "Soft pink and cream florals around the ring stage, with a neon name board for the couple.", includes: ["Ring stage", "Pastel florals", "Name board", "Couple seating"] },
  { title: "Theme birthday party", fn: "Birthday", tone: "ivory", motif: "balloons", text: "Balloon arches, a theme backdrop and a cake table, styled around your child's favourite theme.", includes: ["Balloon arch", "Theme backdrop", "Cake table", "Games and anchor"] },
  { title: "Seemantham in green and gold", fn: "Seemantham", tone: "emerald", motif: "cradle", text: "Banana leaf and jasmine decor with a swing seat for the mother-to-be, in traditional green and gold.", includes: ["Swing seat", "Jasmine and leaf decor", "Bangle ceremony setup", "Guest seating"] },
  { title: "Diya-lit reception", fn: "Reception", tone: "night", motif: "diya", text: "An evening stage glowing with diyas, fairy lights and gold frames, for the reception and family photos.", includes: ["Reception stage", "Diyas and fairy lights", "Couple sofa", "Photo booth"] },
];

/** How we handle the venue. */
export const VENUE_POINTS = [
  { title: "Tell us the date and guests", text: "Haldi at home, reception in a hall: tell us each function and how many people come." },
  { title: "We check every hall for you", text: "We know which kalyana mandapams and function halls in and around Kavali are free on your dates, and what they cost." },
  { title: "We book it in your name", text: "Once you agree, we book the hall and handle the hall manager, power, water and parking." },
];

export const HALL_CHOICES = ["Yes, please find a hall", "No, we have our own place", "Not sure yet"] as const;

export const WHY = [
  { title: "Muhurtham dates, planned early", text: "Good halls fill up fast on auspicious dates. We track them and tell you months ahead which halls are still free." },
  { title: "Parents here, children away", text: "Family in another city or abroad? We plan the function with your parents and share live updates and video calls." },
  { title: "The bill matches the quote", text: "Every service and amount is written in the agreement. Nothing is added without your written approval." },
  { title: "A backup for every vendor", text: "If a photographer, decorator or caterer fails, our backup steps in at no extra cost." },
  { title: "Live tracking page", text: "A private link shows your plan, team, payments and receipts, updated as we work. No app to install." },
  { title: "Leftover food reaches people", text: "With your consent, extra food is picked up for a local shelter instead of being wasted." },
];

export const FAQ = [
  { q: "Which areas do you cover?", a: "Kavali and towns around it, and the rest of Nellore district. For functions further away, message us the place and date and we will tell you what is possible." },
  { q: "Do you own the halls and equipment?", a: "No. We work with checked local halls and vendors and manage them for you. You deal only with us, and one agreement covers everything." },
  { q: "How do payments work?", a: "An advance at booking and the rest in parts before the function, by UPI. Every payment gets a receipt, and the schedule is written in your agreement." },
  { q: "What if a vendor does not turn up?", a: "Every critical vendor has a backup confirmed three days before your function. If one fails, we replace them at no extra cost to you." },
  { q: "Can family living abroad follow the planning?", a: "Yes. You get a private tracking link that shows every step, plus the agreement, updates and receipts on WhatsApp. We can video-call during the function." },
  { q: "Can we change something after booking?", a: "Yes. Each change is priced and confirmed in writing before we apply it, so the final bill always matches what you agreed." },
];
