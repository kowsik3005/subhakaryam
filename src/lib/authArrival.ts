/**
 * True only for the page load that follows clicking an invite/login email link (magic link or
 * PKCE code in the URL). Captured once, at module load, before Supabase or the router can
 * consume those URL parameters — so it's safe to import anywhere and read as a plain constant.
 */
export const arrivedViaAuthLink: boolean = /(?:^|[?&#])(access_token|code|token_hash)=/.test(location.hash + location.search);
