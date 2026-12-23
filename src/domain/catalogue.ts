/**
 * Every service in the public catalogue (nandan-events.vercel.app/catalogue), with a rough
 * starting price at three levels. The catalogue itself shows no prices: these figures are only
 * a first guess so the quote builder works on day one. A price the team saves in
 * Services & Packages always wins over them.
 */

export type Level = "normal" | "standard" | "luxury";
export const LEVELS: { key: Level; label: string }[] = [
  { key: "normal", label: "Normal" },
  { key: "standard", label: "Standard" },
  { key: "luxury", label: "Luxury" },
];
export const levelLabel = (l?: string) => LEVELS.find((x) => x.key === l)?.label || "";

/** What one unit is. "event" is a single price for the job, whatever the guest count. */
export type Unit = "event" | "plate" | "guest" | "person" | "piece" | "hour" | "session" | "room";
/** How many to start with: every guest, one for so many guests, or a fixed number. */
export type QtyRule = "guests" | { per: number } | number;
export type Prices = [normal: number, standard: number, luxury: number];

export interface Service {
  id: string;
  group: string;
  /** The desk's category for this service, used for vendors, checklists and the day plan. */
  cat: string;
  name: string;
  unit: Unit;
  qty: QtyRule;
  prices: Prices;
}
export interface ServiceGroup {
  id: string;
  title: string;
  /** What each level usually means, to explain it to the client. */
  levels: [string, string, string];
}

type Raw = [id: string, name: string, unit: Unit, qty: QtyRule, n: number, s: number, l: number, cat?: string];
const DATA: { id: string; title: string; cat: string; levels: [string, string, string]; items: Raw[] }[] = [
  {
    id: "hall", title: "Venue and Halls", cat: "Hall",
    levels: ["Community or non-AC hall", "AC kalyana mandapam", "Premium convention hall or resort"],
    items: [
      ["hall-mandapam", "Kalyana mandapam booking", "event", 1, 50000, 100000, 200000],
      ["hall-function", "Function and convention halls", "event", 1, 40000, 90000, 200000],
      ["hall-lawn", "Garden, lawn and open-air venues", "event", 1, 30000, 60000, 150000],
      ["hall-home", "Home, terrace and apartment setups", "event", 1, 5000, 10000, 25000, "Decoration"],
      ["hall-visits", "Venue visits and comparison", "event", 1, 0, 0, 0, "Coordination"],
      ["hall-hold", "Date holds with the hall manager", "event", 1, 0, 0, 0, "Coordination"],
      ["hall-checks", "Hall capacity and parking checks", "event", 1, 0, 0, 0, "Coordination"],
      ["hall-temple", "Temple and resort venues", "event", 1, 15000, 50000, 250000],
    ],
  },
  {
    id: "decor", title: "Decoration", cat: "Decoration",
    levels: ["Cloth drapes and artificial flowers", "Fresh and artificial flowers mixed", "Full fresh flowers, designer setup"],
    items: [
      ["decor-stage", "Stage and mandapam decoration", "event", 1, 30000, 60000, 150000],
      ["decor-entrance", "Entrance arch and welcome gate", "event", 1, 5000, 12000, 30000],
      ["decor-flowers", "Fresh and artificial flower work", "event", 1, 8000, 20000, 50000],
      ["decor-thoranam", "Mango-leaf thoranams, banana trees", "event", 1, 2000, 4000, 8000],
      ["decor-haldi", "Haldi, Mehendi and Sangeet setups", "event", 1, 8000, 15000, 40000],
      ["decor-pooja", "Pooja and housewarming decor", "event", 1, 5000, 10000, 25000],
      ["decor-cradle", "Cradle and Seemantham decor", "event", 1, 6000, 12000, 30000],
      ["decor-balloon", "Balloon and theme backdrops", "event", 1, 5000, 10000, 30000],
      ["decor-selfie", "Selfie corner and photo booth", "event", 1, 3000, 7000, 18000],
      ["decor-kolam", "Kolam and rangoli artists", "event", 1, 1500, 3000, 8000],
      ["decor-lights", "Serial and fairy lighting", "event", 1, 4000, 10000, 25000],
      ["decor-car", "Bride and groom car decoration", "event", 1, 2000, 4000, 10000],
    ],
  },
  {
    id: "food", title: "Catering and Food", cat: "Catering",
    levels: ["Simple menu", "Full traditional menu", "Grand menu with specials"],
    items: [
      ["food-veg", "Traditional veg meals on leaf or plate", "plate", "guests", 180, 280, 500],
      ["food-nonveg", "Non-veg menus", "plate", "guests", 280, 420, 750],
      ["food-tiffin", "Breakfast and tiffin counters", "plate", "guests", 80, 120, 220],
      ["food-live", "Live dosa, chaat and jalebi counters", "event", 1, 8000, 15000, 35000],
      ["food-sweets", "Sweets, snacks and desserts", "guest", "guests", 40, 70, 150],
      ["food-drinks", "Welcome drinks and buttermilk", "guest", "guests", 15, 30, 70],
      ["food-ice", "Ice cream and dessert counters", "guest", "guests", 30, 50, 120],
      ["food-tea", "Tea and coffee service", "guest", "guests", 15, 25, 50],
      ["food-staff", "Trained serving staff", "person", { per: 40 }, 700, 900, 1500],
      ["food-water", "Water cans and bottles", "guest", "guests", 5, 10, 20],
      ["food-plates", "Plates, cups and disposables", "guest", "guests", 10, 18, 40],
      ["food-charity", "Leftover food sent to charity", "event", 1, 0, 0, 0],
    ],
  },
  {
    id: "photo", title: "Photography and Video", cat: "Photo and video",
    levels: ["One camera, soft copies", "Two cameras with edited album", "Full crew, cinematic edit"],
    items: [
      ["photo-trad", "Traditional photography", "event", 1, 8000, 15000, 30000],
      ["photo-candid", "Candid photography", "event", 1, 12000, 20000, 45000],
      ["photo-video", "Full event videography", "event", 1, 10000, 18000, 35000],
      ["photo-film", "Cinematic wedding film", "event", 1, 20000, 35000, 80000],
      ["photo-drone", "Drone shots", "event", 1, 6000, 10000, 20000],
      ["photo-prepost", "Pre- and post-wedding shoots", "event", 1, 12000, 25000, 60000],
      ["photo-reels", "Instagram reels", "event", 1, 3000, 6000, 15000],
      ["photo-album", "Albums and photo frames", "piece", 1, 6000, 12000, 25000],
      ["photo-led", "LED screen and live projection", "event", 1, 12000, 20000, 45000],
      ["photo-live", "Live streaming for family abroad", "event", 1, 5000, 8000, 18000],
    ],
  },
  {
    id: "makeup", title: "Makeup and Styling", cat: "Makeup",
    levels: ["Simple look", "HD makeup", "Senior artist, airbrush or premium"],
    items: [
      ["makeup-bride", "Bridal makeup and hairstyling", "session", 1, 8000, 15000, 35000],
      ["makeup-groom", "Groom makeup and styling", "session", 1, 2000, 4000, 10000],
      ["makeup-family", "Family makeup", "person", 4, 1000, 2000, 4500],
      ["makeup-saree", "Saree draping", "person", 4, 300, 500, 1200],
      ["makeup-mehendi", "Mehendi artists", "person", 10, 200, 500, 1200, "Mehendi"],
      ["makeup-jewel", "Jewellery and costume rental", "event", 1, 3000, 8000, 25000],
      ["makeup-nail", "Nail art", "person", 1, 500, 1000, 2500],
      ["makeup-trial", "Trial sessions before the day", "session", 1, 1500, 3000, 6000],
    ],
  },
  {
    id: "ritual", title: "Rituals and Traditions", cat: "Priest and rituals",
    levels: ["Basic pooja", "Full traditional rituals", "Elaborate rituals with senior purohits"],
    items: [
      ["ritual-purohit", "Purohit arrangement", "event", 1, 5000, 11000, 25000],
      ["ritual-samagri", "Pooja items and samagri", "event", 1, 2500, 5000, 12000],
      ["ritual-muhurtham", "Muhurtham timing guidance", "event", 1, 0, 0, 0],
      ["ritual-vadyam", "Mangala vadyam: nadaswaram and dolu", "event", 1, 8000, 15000, 35000],
      ["ritual-pelli", "Pelli kuthuru and pelli koduku setup", "event", 1, 5000, 10000, 25000],
      ["ritual-talambralu", "Talambralu and ritual items", "event", 1, 2000, 4000, 10000],
      ["ritual-seemantham", "Seemantham, barasala, annaprasana", "event", 1, 4000, 8000, 18000],
      ["ritual-vratham", "Satyanarayana vratham setup", "event", 1, 4000, 7500, 15000],
      ["ritual-gruha", "Gruha pravesham kalasam and pooja", "event", 1, 5000, 10000, 20000],
    ],
  },
  {
    id: "tent", title: "Tent, Seating and Furniture", cat: "Tent, sound and lights",
    levels: ["Basic shamiana and plastic chairs", "Covered chairs and carpets", "Designer tent and sofa seating"],
    items: [
      ["tent-shamiana", "Shamiana and tents", "event", 1, 8000, 18000, 50000],
      ["tent-chairs", "Chairs, sofas and VIP seating", "guest", "guests", 8, 18, 50],
      ["tent-tables", "Dining tables and covers", "guest", "guests", 8, 15, 35],
      ["tent-stage", "Stage platforms and carpets", "event", 1, 5000, 10000, 25000],
      ["tent-fans", "Fans, coolers and portable AC", "event", 1, 4000, 10000, 30000],
      ["tent-power", "Generator and power backup", "event", 1, 6000, 10000, 20000],
    ],
  },
  {
    id: "sound", title: "Sound, Light and Entertainment", cat: "Entertainment",
    levels: ["Speaker and mic", "Full sound with operator", "Professional show setup"],
    items: [
      ["sound-system", "Sound system and microphones", "event", 1, 4000, 10000, 25000, "Tent, sound and lights"],
      ["sound-dj", "DJ and music", "event", 1, 8000, 18000, 45000],
      ["sound-band", "Live band and orchestra", "event", 1, 20000, 40000, 100000],
      ["sound-classical", "Classical music and dance", "event", 1, 8000, 18000, 40000],
      ["sound-anchor", "Anchor and emcee", "event", 1, 4000, 8000, 20000],
      ["sound-games", "Games for guests", "event", 1, 2000, 5000, 12000],
      ["sound-kids", "Kids: magician, games, bouncy castle", "event", 1, 4000, 9000, 20000],
      ["sound-baraat", "Baraat band and procession", "event", 1, 10000, 20000, 50000],
      ["sound-pyro", "Cold pyro and fireworks (licensed only)", "event", 1, 5000, 12000, 35000],
      ["sound-lights", "Stage and event lighting", "event", 1, 6000, 15000, 40000, "Tent, sound and lights"],
    ],
  },
  {
    id: "print", title: "Invitations and Printing", cat: "Printing",
    levels: ["Simple print", "Good paper and design", "Premium box or custom design"],
    items: [
      ["print-cards", "Printed invitation cards", "piece", { per: 3 }, 15, 35, 120],
      ["print-video", "Video and WhatsApp invitations", "event", 1, 1000, 2500, 8000],
      ["print-boards", "Name and welcome boards", "piece", 1, 800, 2000, 5000],
      ["print-flex", "Flex banners", "piece", 2, 600, 1200, 2500],
      ["print-thanks", "Thank-you cards", "piece", { per: 3 }, 8, 15, 40],
      ["print-rsvp", "Guest list and RSVP tracking", "event", 1, 2000, 4000, 10000],
    ],
  },
  {
    id: "gift", title: "Gifts and Sweets", cat: "Return gifts",
    levels: ["Simple", "Good quality", "Premium"],
    items: [
      ["gift-return", "Return gifts", "piece", { per: 3 }, 50, 120, 400],
      ["gift-tambulam", "Tambulam bags", "piece", { per: 3 }, 25, 50, 120],
      ["gift-hamper", "Gift hampers", "piece", 10, 400, 900, 2500],
      ["gift-cake", "Customised cakes", "piece", 1, 1500, 3500, 9000, "Bakery"],
      ["gift-sweets", "Sweet boxes for guests", "piece", { per: 3 }, 60, 120, 300],
    ],
  },
  {
    id: "car", title: "Transport and Guest Care", cat: "Transport",
    levels: ["Basic", "Comfortable", "Premium cars and rooms"],
    items: [
      ["car-couple", "Decorated cars for the couple", "event", 1, 5000, 9000, 25000],
      ["car-pickup", "Guest pickup and drop", "event", 1, 5000, 12000, 30000],
      ["car-rooms", "Rooms for out-of-town guests", "room", 5, 900, 1800, 4000],
      ["car-desk", "Reception desk and welcome", "event", 1, 2000, 4000, 10000],
      ["car-parking", "Parking attendants", "person", { per: 200 }, 700, 900, 1500],
      ["car-elders", "Help for elders and wheelchairs", "event", 1, 1000, 2000, 5000],
    ],
  },
  {
    id: "support", title: "Support Services", cat: "Support staff",
    levels: ["Basic", "Trained staff", "Agency staff in uniform"],
    items: [
      ["support-security", "Security guards", "person", { per: 250 }, 800, 1200, 2000],
      ["support-clean", "Cleaning and housekeeping", "event", 1, 2000, 4000, 10000],
      ["support-valet", "Valet parking", "event", 1, 5000, 9000, 20000],
      ["support-medical", "First-aid kit and medical support", "event", 1, 1000, 3000, 12000],
    ],
  },
];

export const SERVICE_GROUPS: ServiceGroup[] = DATA.map(({ id, title, levels }) => ({ id, title, levels }));
export const SERVICES: Service[] = DATA.flatMap((g) =>
  g.items.map(([id, name, unit, qty, n, s, l, cat]) => ({ id, group: g.id, cat: cat || g.cat, name, unit, qty, prices: [n, s, l] as Prices })),
);
export const SERVICE_BY_ID: ReadonlyMap<string, Service> = new Map(SERVICES.map((s) => [s.id, s]));

/** Services that function usually needs, shown first. First match wins, so narrower names come first. */
const SUGGEST: [RegExp, string[]][] = [
  [/haldi/i, ["decor-haldi", "photo-trad", "decor-selfie", "sound-system", "food-tiffin", "food-drinks", "tent-chairs"]],
  [/mehendi|mehndi/i, ["makeup-mehendi", "decor-haldi", "sound-system", "food-sweets", "food-drinks", "photo-candid"]],
  [/sangeet/i, ["decor-haldi", "sound-dj", "sound-lights", "sound-anchor", "food-veg", "photo-video", "photo-reels"]],
  [/pelli ?ku?thuru|pelli ?koduku/i, ["ritual-pelli", "makeup-bride", "photo-trad", "decor-thoranam", "food-tiffin"]],
  [/half|saree/i, ["decor-stage", "makeup-bride", "photo-trad", "photo-video", "food-veg", "sound-system", "gift-return"]],
  [/muhurtham|wedding|marriage|pelli/i, ["hall-mandapam", "decor-stage", "ritual-purohit", "ritual-vadyam", "ritual-samagri", "makeup-bride", "photo-trad", "photo-candid", "photo-video", "food-veg", "tent-chairs", "decor-car"]],
  [/reception/i, ["hall-function", "decor-stage", "sound-lights", "sound-system", "photo-candid", "photo-led", "food-veg", "food-live", "food-ice", "sound-anchor"]],
  [/engage|ring|nischay/i, ["hall-function", "decor-stage", "photo-trad", "makeup-bride", "food-veg", "sound-system", "gift-cake"]],
  [/birthday|cake/i, ["decor-balloon", "gift-cake", "sound-kids", "sound-anchor", "photo-trad", "food-veg", "gift-return"]],
  [/baby shower|seemantham/i, ["decor-cradle", "ritual-seemantham", "photo-trad", "food-veg", "tent-chairs"]],
  [/naming|barasala|cradle/i, ["decor-cradle", "ritual-seemantham", "photo-trad", "food-veg", "sound-system"]],
  [/house|gruha/i, ["ritual-gruha", "ritual-samagri", "decor-pooja", "decor-thoranam", "tent-shamiana", "food-veg", "photo-trad"]],
  [/upanayan/i, ["ritual-purohit", "ritual-samagri", "ritual-vadyam", "tent-shamiana", "food-veg", "photo-trad"]],
  [/vratham|pooja|puja/i, ["ritual-vratham", "ritual-samagri", "decor-pooja", "food-veg", "photo-trad"]],
  [/corporate|office/i, ["hall-function", "photo-led", "sound-system", "sound-lights", "sound-anchor", "food-veg", "print-flex", "car-pickup"]],
  [/annivers/i, ["decor-stage", "gift-cake", "photo-trad", "sound-system", "sound-lights", "food-veg"]],
];
const ANY = ["decor-stage", "photo-trad", "food-veg", "sound-system", "tent-chairs"];
export const suggestedFor = (...names: string[]): string[] => {
  for (const n of names) for (const [re, ids] of SUGGEST) if (n && re.test(n)) return ids;
  return ANY;
};

/** Older vendor categories that mean the same trade as a service category. */
const TRADES: Record<string, string[]> = {
  "Photo and video": ["photography", "videography", "photo"],
  "Tent, sound and lights": ["sound and lighting", "tent and stage", "furniture"],
  Entertainment: ["sound and lighting"],
  Transport: ["transportation"],
  Decoration: ["flowers"],
  Mehendi: ["makeup"],
};
/** How well a vendor fits a service: 2 gives exactly this, 1 same trade, 0 neither. */
export function vendorFit(v: { cat: string; services?: string[] }, svc: string | undefined, cat: string): 0 | 1 | 2 {
  if (svc && v.services?.includes(svc)) return 2;
  const c = v.cat.trim().toLowerCase();
  return c === cat.trim().toLowerCase() || (TRADES[cat] || []).includes(c) ? 1 : 0;
}

/** What is still missing from a vendor's details before we can call, assign and pay them. */
export function vendorMissing(v: { phone: string; cat: string; rate: number; payDetails: string; services?: string[] }, withServices: boolean): string[] {
  const out: string[] = [];
  if (!v.phone.trim()) out.push("phone");
  if (withServices && !v.services?.length) out.push("services");
  if (!v.rate) out.push("usual rate");
  if (!v.payDetails.trim()) out.push("payment details");
  return out;
}
