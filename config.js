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
    instagram: ""                        // handle without @, e.g. "nandanevents.in" (link stays hidden until set)
  }
};
