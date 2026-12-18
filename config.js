// Nandan Events: one place for business details and the database connection.
// supabaseAnonKey: paste the "anon / publishable" key from Supabase > Project Settings > API
// (it is public by design; data is protected by row-level security). Leave empty for demo mode.
window.SK_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  business: {
    name: "Nandan Events",
    tagline: "Your Celebration, Our Responsibility.",
    whatsapp: "916301727020",           // enquiries go here (digits only, with country code)
    email: "nandanevents.in@gmail.com",
    people: [
      { name: "Kowsik", phone: "+91 90147 60259", tel: "919014760259" },
      { name: "Mano Sravya", phone: "+91 83411 21915", tel: "918341121915" }
    ],
    instagram: "",                       // handle without @, e.g. "nandanevents.in" (link stays hidden until set)
    city: "",                            // your home city, e.g. "Vijayawada": shown on the site and to Google
    areas: "",                           // other places you cover, e.g. "Guntur, Eluru and nearby towns"

    // Packages shown on the website. "from" is the starting price in rupees; 0 shows "Ask for a quote".
    packages: [
      { name: "Essential", for: "Birthdays, poojas and small family functions", from: 0,
        includes: ["Theme and backdrop decoration", "Photography", "Sound system", "Day-of coordination"] },
      { name: "Complete", for: "Engagements, half-saree, housewarmings and receptions", from: 0, popular: true,
        includes: ["Venue booking and coordination", "Stage decoration", "Veg catering with serving staff", "Photography", "Sound system", "Event coordinator for the day"] },
      { name: "Wedding", for: "Every wedding function, from pelli kuthuru to reception", from: 0,
        includes: ["Venue and mandapam", "Stage, entrance and flower decoration", "Catering", "Photo and cinematic video", "Bridal makeup", "Purohit and mangala vadyam", "Coordinator team all day"] }
    ],

    // Photos of your own events. Put the files in assets/gallery/ and list them here.
    // e.g. { src: "assets/gallery/haldi-1.jpg", caption: "Haldi decor, Vijayawada" }. The section stays hidden while empty.
    gallery: [],

    // Words from happy families, only with their permission.
    // e.g. { name: "Ravi garu", event: "Daughter's half-saree function", text: "Everything was on time..." }. Hidden while empty.
    testimonials: []
  }
};
