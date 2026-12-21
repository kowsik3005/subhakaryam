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
  email: "nandanevents.in@gmail.com",
  /** Promise printed in the catalogue. */
  reply: "Free first planning call · Reply within 2 hours",
  reach: "We plan celebrations wherever you are",
};

/** Public address of the live site, used for search tags when Vercel does not give one. */
export const SITE_URL = "https://nandan-events.vercel.app";

/** The two people named in the catalogue. Each takes calls and WhatsApp messages. */
export const CONTACTS = [
  { name: "Kowsik", phoneDisplay: "+91 90147 60259", digits: "919014760259" },
  { name: "Mano Sravya", phoneDisplay: "+91 83411 21915", digits: "918341121915" },
];

declare const __CATALOGUE__: string | undefined;
/** The catalogue PDF in public/, or empty when the file is not there (then no download button shows). */
export const CATALOGUE_PDF: string = typeof __CATALOGUE__ === "string" ? __CATALOGUE__ : "";

export const instagramUrl = (handle = BUSINESS.instagram) => (handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : "");
export const whatsappUrl = (text?: string, digits = BUSINESS.whatsapp) => `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
/** tel: link for a number written any way, like "+91 63017 27020". */
export const telUrl = (phone = BUSINESS.phoneDisplay) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** Words that take turns in the opening headline. */
export const HERO_WORDS = ["Weddings", "Engagements", "Receptions", "Sangeet", "Half-saree functions", "Seemantham", "Upanayanam", "Housewarmings", "Birthdays", "Corporate events"];

/** The moving ribbon under the opening section. */
export const RIBBON = ["Kalyana mandapams", "Wedding decor", "Purohit", "Mangala vadyam", "Catering", "Photography", "Videography", "Bridal makeup", "Mehendi", "DJ and sound", "Wedding cars", "Invitations", "Return gifts", "Corporate events"];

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

export type IconKey = "ring" | "heart" | "cake" | "bloom" | "cradle" | "house" | "lamp" | "sparkle" | "sun" | "music" | "crown" | "thread" | "pooja" | "work" | "people";

/** The 15 functions from the catalogue. */
export const FUNCTIONS: { title: string; icon: IconKey; text: string }[] = [
  { title: "Weddings", icon: "ring", text: "Kalyana mandapam, mandapam decoration, purohit and mangala vadyam, food, photo and video, makeup and wedding cars." },
  { title: "Engagements", icon: "heart", text: "Ring ceremony stage, flower work, photography, seating, food and a coordinator for the whole function." },
  { title: "Receptions", icon: "sparkle", text: "Reception stage, couple seating, lighting, sound, dinner counters and LED screen for the guests." },
  { title: "Haldi and Mehendi", icon: "sun", text: "Haldi and mehendi setups, marigold and flower decor, mehendi artists, floor seating and music." },
  { title: "Sangeet", icon: "music", text: "Sangeet stage and lighting, DJ or live band, sound system and an anchor to run the evening." },
  { title: "Half-saree functions", icon: "crown", text: "Stage and flower decoration, makeup and saree draping, photography, food and return gifts." },
  { title: "Seemantham", icon: "bloom", text: "Seemantham decor, purohit and ritual items, seating, food and photography for the family." },
  { title: "Naming ceremonies", icon: "cradle", text: "Cradle decoration, barasala and annaprasana with a purohit, photography and sound." },
  { title: "Birthdays", icon: "cake", text: "Balloon and theme backdrops, customised cake, games, magician, anchor and photography." },
  { title: "Housewarmings", icon: "house", text: "Gruha pravesham kalasam and pooja, purohit, mango-leaf thoranams, tent, food and photos." },
  { title: "Anniversaries", icon: "lamp", text: "Stage and theme decoration, cake, photo and video, lighting and music." },
  { title: "Upanayanam", icon: "thread", text: "Purohit and ritual items, mangala vadyam, shamiana and seating, traditional meals and photography." },
  { title: "Vratham and poojas", icon: "pooja", text: "Satyanarayana vratham and pooja setup, samagri, purohit, decoration and meals for guests." },
  { title: "Corporate events", icon: "work", text: "Venue, stage and LED screen, sound and lighting, anchor, catering, banners and guest pickup." },
  { title: "Get-togethers", icon: "people", text: "Hall, terrace or home setup, food counters, music, games and photography for family and friends." },
];

export type ServiceIcon = "hall" | "decor" | "food" | "photo" | "makeup" | "ritual" | "tent" | "sound" | "print" | "gift" | "car" | "support";

/** The 12 service groups from the catalogue, with every item. */
export const SERVICE_GROUPS: { title: string; sub: string; icon: ServiceIcon; items: string[] }[] = [
  {
    title: "Venue and Halls",
    sub: "The right place, on the right muhurtham",
    icon: "hall",
    items: ["Kalyana mandapam booking", "Function and convention halls", "Garden, lawn and open-air venues", "Home, terrace and apartment setups", "Venue visits and comparison", "Date holds with the hall manager", "Hall capacity and parking checks", "Temple and resort venues"],
  },
  {
    title: "Decoration",
    sub: "Stages and spaces that feel like you",
    icon: "decor",
    items: [
      "Stage and mandapam decoration",
      "Entrance arch and welcome gate",
      "Fresh and artificial flower work",
      "Mango-leaf thoranams, banana trees",
      "Haldi, Mehendi and Sangeet setups",
      "Pooja and housewarming decor",
      "Cradle and Seemantham decor",
      "Balloon and theme backdrops",
      "Selfie corner and photo booth",
      "Kolam and rangoli artists",
      "Serial and fairy lighting",
      "Bride and groom car decoration",
    ],
  },
  {
    title: "Catering and Food",
    sub: "Traditional taste, served with care",
    icon: "food",
    items: [
      "Traditional veg meals on leaf or plate",
      "Non-veg menus",
      "Breakfast and tiffin counters",
      "Live dosa, chaat and jalebi counters",
      "Sweets, snacks and desserts",
      "Welcome drinks and buttermilk",
      "Ice cream and dessert counters",
      "Tea and coffee service",
      "Trained serving staff",
      "Water cans and bottles",
      "Plates, cups and disposables",
      "Leftover food sent to charity",
    ],
  },
  {
    title: "Photography and Video",
    sub: "Every moment, kept forever",
    icon: "photo",
    items: ["Traditional photography", "Candid photography", "Full event videography", "Cinematic wedding film", "Drone shots", "Pre- and post-wedding shoots", "Instagram reels", "Albums and photo frames", "LED screen and live projection", "Live streaming for family abroad"],
  },
  {
    title: "Makeup and Styling",
    sub: "Look and feel your best",
    icon: "makeup",
    items: ["Bridal makeup and hairstyling", "Groom makeup and styling", "Family makeup", "Saree draping", "Mehendi artists", "Jewellery and costume rental", "Nail art", "Trial sessions before the day"],
  },
  {
    title: "Rituals and Traditions",
    sub: "Every custom, done the right way",
    icon: "ritual",
    items: [
      "Purohit arrangement",
      "Pooja items and samagri",
      "Muhurtham timing guidance",
      "Mangala vadyam: nadaswaram and dolu",
      "Pelli kuthuru and pelli koduku setup",
      "Talambralu and ritual items",
      "Seemantham, barasala, annaprasana",
      "Satyanarayana vratham setup",
      "Gruha pravesham kalasam and pooja",
    ],
  },
  {
    title: "Tent, Seating and Furniture",
    sub: "Comfort for every guest",
    icon: "tent",
    items: ["Shamiana and tents", "Chairs, sofas and VIP seating", "Dining tables and covers", "Stage platforms and carpets", "Fans, coolers and portable AC", "Generator and power backup"],
  },
  {
    title: "Sound, Light and Entertainment",
    sub: "The mood that guests remember",
    icon: "sound",
    items: [
      "Sound system and microphones",
      "DJ and music",
      "Live band and orchestra",
      "Classical music and dance",
      "Anchor and emcee",
      "Games for guests",
      "Kids: magician, games, bouncy castle",
      "Baraat band and procession",
      "Cold pyro and fireworks (licensed only)",
      "Stage and event lighting",
    ],
  },
  {
    title: "Invitations and Printing",
    sub: "The first glimpse of your celebration",
    icon: "print",
    items: ["Printed invitation cards", "Video and WhatsApp invitations", "Name and welcome boards", "Flex banners", "Thank-you cards", "Guest list and RSVP tracking"],
  },
  {
    title: "Gifts and Sweets",
    sub: "Send every guest home happy",
    icon: "gift",
    items: ["Return gifts", "Tambulam bags", "Gift hampers", "Customised cakes", "Sweet boxes for guests"],
  },
  {
    title: "Transport and Guest Care",
    sub: "Smooth arrivals, happy elders",
    icon: "car",
    items: ["Decorated cars for the couple", "Guest pickup and drop", "Rooms for out-of-town guests", "Reception desk and welcome", "Parking attendants", "Help for elders and wheelchairs"],
  },
  {
    title: "Support Services",
    sub: "The quiet work behind a smooth day",
    icon: "support",
    items: ["Security guards", "Cleaning and housekeeping", "Valet parking", "First-aid kit and medical support"],
  },
];

/** The three promises at the top of the catalogue. */
export const PROMISES = [
  { title: "One written quote", text: "Every service and amount listed before you pay any advance." },
  { title: "A receipt for every rupee", text: "A clear payment plan, and the final bill matches the agreement." },
  { title: "Backup for every vendor", text: "If anyone fails on the day, our backup steps in at no extra cost." },
];

/** How we work, as in the catalogue. */
export const STEPS = [
  { title: "Tell us", text: "Date, guests, place and your wishes. A ten-minute call or a WhatsApp message is enough, and the first planning call is free." },
  { title: "We plan", text: "We check which halls and vendors are free on your date and bring you the options, with every service and amount written down." },
  { title: "You approve", text: "A written agreement and payment plan, sent to you as a PDF. Nothing is booked until you say yes." },
  { title: "We deliver", text: "Our coordinator stays with you all day, from setup to the last guest leaving, so your family can be with the guests." },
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
 * Ideas for a function, shown as drawings while GALLERY has no photos.
 * These are styles we can set up, not photos of past work; the section says so.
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

/** The Nandan difference: the catalogue's seven points, plus one coordinator on the day. */
export const WHY = [
  { title: "End-to-end planning", text: "Budget, vendors, timings and a coordinator, handled by one team. You deal only with us." },
  { title: "Live tracking link", text: "Follow your event on your phone: team, payments, receipts and checklist, updated as we work. No app to install." },
  { title: "Muhurtham dates first", text: "Good halls fill up fast on auspicious dates. We track them and secure halls and vendors months ahead." },
  { title: "Family abroad included", text: "Children in another city or abroad? Video updates, live streaming and online payments keep everyone part of it." },
  { title: "No-surprise billing", text: "The final bill matches your agreement. Any change is priced and added only with your approval." },
  { title: "Eco-friendly options", text: "Plastic-free decoration on request, and with your consent leftover food is shared with those in need." },
  { title: "Backup for every vendor", text: "If a photographer, decorator or caterer fails on the day, our backup steps in at no extra cost to you." },
  { title: "One of us beside you", text: "A coordinator from our team stays from setup until the last guest leaves, so you can enjoy the day." },
];

export const FAQ = [
  { q: "Is the first planning call free?", a: "Yes. The first planning call is free, and we reply within 2 hours between 9 am and 9 pm. Call or WhatsApp us, or send the form on this page." },
  { q: "Which areas do you cover?", a: "We are based in Kavali and plan functions across Nellore district. We plan celebrations wherever you are: for a function further away, message us the place and date and we will tell you what we can arrange there." },
  { q: "Do you arrange the purohit and mangala vadyam?", a: "Yes. We arrange a purohit, pooja items and samagri, and nadaswaram and dolu for weddings, upanayanam, gruha pravesham, seemantham, vratham and other rituals, with guidance on muhurtham timing." },
  { q: "Can we choose only some services?", a: "Yes. Choose everything, or only what you need: just the hall and decoration, just catering, or just photography. Each service is listed in your written quote." },
  { q: "Do you own the halls and equipment?", a: "No. We work with checked local halls and vendors and manage them for you. You deal only with us, and one agreement covers everything." },
  { q: "How do payments work?", a: "An advance at booking and the rest in parts before the function, by UPI. Every payment gets a receipt, and the schedule is written in your agreement." },
  { q: "What if a vendor does not turn up?", a: "Every critical vendor has a backup confirmed three days before your function. If one fails, we replace them at no extra cost to you." },
  { q: "Can family living abroad follow the planning?", a: "Yes. You get a private tracking link that shows every step, plus the agreement, updates and receipts on WhatsApp. We can video-call during the function." },
  { q: "Can we change something after booking?", a: "Yes. Each change is priced and confirmed in writing before we apply it, so the final bill always matches what you agreed." },
];
