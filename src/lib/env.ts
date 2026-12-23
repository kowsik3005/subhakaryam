const e = import.meta.env;

export const ENV = {
  supabaseUrl: (e.VITE_SUPABASE_URL as string | undefined)?.trim() || "",
  supabaseAnonKey: (e.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || "",
  customerSiteUrl: ((e.VITE_CUSTOMER_SITE_URL as string | undefined)?.trim() || "").replace(/\/$/, ""),
};

export const isLive = !!(ENV.supabaseUrl && ENV.supabaseAnonKey);

/** Customer-facing tracking link, served by the customer website. */
/** A vendor's private page for one event. */
export const jobUrl = (token: string) => (token ? `${ENV.customerSiteUrl || location.origin}/job/${token}` : "");
export const trackingUrl = (token: string) => (token ? `${ENV.customerSiteUrl || location.origin}/track/${token}` : "");
