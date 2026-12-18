/** Site copy and business details. Contact details come from env so they can change without a code edit. */
/** Empty when this file is read at build time by vite.config.ts, where import.meta.env does not exist. */
const env: Record<string, string | undefined> = (import.meta as { env?: Record<string, string | undefined> }).env || {};

export const BUSINESS = {
  name: (env.VITE_BUSINESS_NAME as string) || "Nandan Events",
  short: "Nandan Events",
  whatsapp: (env.VITE_WHATSAPP as string) || "910000000000",
  phoneDisplay: (env.VITE_PHONE_DISPLAY as string) || "+91 00000 00000",
  town: "Kavali",
  region: "SPSR Nellore district",
  address: ["Kavali, SPSR Nellore district", "Andhra Pradesh 524201"],
  hours: "9 am to 9 pm, every day",
  deskUrl: (env.VITE_DESK_URL as string) || "",
  /** Instagram handle without the @. Empty hides every Instagram link. */
  instagram: ((env.VITE_INSTAGRAM as string) || "").trim().replace(/^@/, ""),
};

export const instagramUrl = (handle = BUSINESS.instagram) => (handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : "");

/** Who we are, shown in the About section. Edit freely. */
export const ABOUT = {
  title: "A local team that stays with you on the day",
  paras: [
    "Nandan Events is a family function planning team from Kavali. We started because families here were running between hall managers, decorators, photographers and caterers, with no one person responsible for the whole day.",
    "Now one team does that work for you. We check halls and vendors, put every service and amount in writing, and one of us stays from setup until the last guest leaves.",
  ],
  points: ["Based in Kavali", "Written quote before any advance", "Checked local vendors, with backups"],
};

/** Where a visitor heard about us. Stored with each enquiry so we can see which marketing works. */
export const SOURCES = ["Instagram", "WhatsApp", "Friend or family", "Google", "Saw one of our functions", "Other"] as const;

/**
 * Photos of our functions. Put each file in public/gallery/ and list it here, best first.
 * The section stays hidden until there is at least one photo.
 */
export const GALLERY: { src: string; alt: string; caption?: string }[] = [];

/**
 * What families said about us, in their words and with their permission.
 * The section stays hidden until there is at least one.
 */
export const STORIES: { quote: string; name: string; fn: string }[] = [];

export type IconKey = "ring" | "heart" | "cake" | "bloom" | "cradle" | "house" | "lamp";

export const FUNCTIONS: { title: string; icon: IconKey; text: string }[] = [
  { title: "Weddings", icon: "ring", text: "Mandapam, decoration, photo and video, food, makeup and a programme for every function." },
  { title: "Engagements", icon: "heart", text: "Stage, photography, seating and a coordinator for the whole function." },
  { title: "Kids' birthdays", icon: "cake", text: "Theme decoration, games, anchor, photography and sound." },
  { title: "Baby showers", icon: "bloom", text: "Seemantham decoration, seating, photos and games for the guests." },
  { title: "Naming ceremonies", icon: "cradle", text: "Cradle decoration, backdrop, photography and sound." },
  { title: "Housewarmings", icon: "house", text: "Entrance and pooja decoration, tent and chairs, photography." },
  { title: "Anniversaries", icon: "lamp", text: "Stage and theme decoration, photo and video, lighting." },
];

export const STEPS = [
  { title: "Tell us your plan", text: "Date, guests, area and what you need. A ten-minute call is enough." },
  { title: "We check halls and vendors", text: "We confirm which halls and vendors are free on your date." },
  { title: "Written agreement", text: "Every service and amount listed, with a clear payment schedule. Sent as a PDF." },
  { title: "We run the day", text: "One of us stays from setup to handover. You stay with your guests." },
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
    items: ["Everything in Complete", "Mandapam and stage decoration", "Photo, video and makeup", "Programme for haldi, muhurtham, reception", "Two coordinators on site"],
    featured: false,
  },
];

/** How we handle the venue, shown where the hall finder used to be. */
export const VENUE_POINTS = [
  { title: "Tell us the date and guests", text: "Haldi at home, reception in a hall: tell us each function and how many people come." },
  { title: "We check every hall for you", text: "We know which kalyana mandapams and function halls in and around Kavali are free on your dates, and what they cost." },
  { title: "We book it in your name", text: "Once you agree, we book the hall and handle the hall manager, power, water and parking. One less thing for your family." },
];

export const HALL_CHOICES = ["Yes, please find a hall", "No, we have our own place", "Not sure yet"] as const;

export const WHY = [
  { title: "Muhurtham dates, planned early", text: "Good halls fill up fast on auspicious dates. We track them and tell you months ahead which halls are still free." },
  { title: "Parents here, children away", text: "Family in another city or abroad? We plan the function for your parents and share live updates and video calls." },
  { title: "The bill matches the quote", text: "Every service and amount is written in the agreement. Nothing is added without your written approval." },
  { title: "A backup for every vendor", text: "If a photographer, decorator or caterer fails, our backup steps in at no extra cost." },
  { title: "Live tracking page", text: "A private link shows your plan, team, payments and receipts, updated as we work. No app to install." },
  { title: "Leftover food reaches people", text: "With your consent, extra food is picked up for a local shelter instead of being wasted." },
];

export const FAQ = [
  { q: "Do you own the halls and equipment?", a: "No. We work with checked local halls and vendors and manage them for you. You deal only with us, and one agreement covers everything." },
  { q: "How do payments work?", a: "An advance at booking and the rest in parts before the function, by UPI. Every payment gets a receipt, and the schedule is written in your agreement." },
  { q: "What if a vendor does not turn up?", a: "Every critical vendor has a backup confirmed three days before your function. If one fails, we replace them at no extra cost to you." },
  { q: "Can family living abroad follow the planning?", a: "Yes. You get a private tracking link that shows every step, plus the agreement, updates and receipts on WhatsApp. We can video-call during the function." },
  { q: "Can we change something after booking?", a: "Yes. Each change is priced and confirmed in writing before we apply it, so the final bill always matches what you agreed." },
];
