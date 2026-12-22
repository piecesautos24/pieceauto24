// STF B2B connector settings — kept free of server code so the admin form (client side) can use the template.
export const STF_DRIVER = "stf_b2b";

export type StfConfig = {
  driver?: string;
  /** Path of the request the STF sign-in box sends. Seen on 2026-12-22: POST /api/login.php, JSON { login, password }. */
  loginPath?: string;
  /** Page opened first to receive the initial session cookie. Default "/". Set null to skip. */
  loginPagePath?: string | null;
  loginFormat?: "form" | "json";
  loginUserField?: string; // default "login"
  loginPasswordField?: string; // default "password"
  loginExtraFields?: Record<string, string>;
  searchPath?: string; // default "/api/articles.php"
  searchLimit?: number; // default 20
  testReference?: string; // default "590200"
  cacheMinutes?: number; // default 30
  minIntervalMs?: number; // default 1000
  maxRefreshPerRun?: number; // scheduled refresh of known references, default 5 (max 20)
  importEquivalents?: boolean; // import items returned for a search that are not the searched reference
  importPhotos?: boolean; // default false
  fields?: Partial<Record<"price" | "net" | "discount" | "stock" | "brand", string>>;
};

export const STF_TEMPLATE: StfConfig = {
  driver: STF_DRIVER,
  loginPath: "/api/login.php",
  loginPagePath: "/",
  loginFormat: "json",
  loginUserField: "login",
  loginPasswordField: "password",
  searchPath: "/api/articles.php",
  searchLimit: 20,
  testReference: "590200",
  cacheMinutes: 30,
  minIntervalMs: 1000,
  maxRefreshPerRun: 5,
  importEquivalents: false,
  importPhotos: false,
};
