import type { MetadataRoute } from "next";

// Test site: search engines are kept out unless ALLOW_INDEXING=true (set it at the real launch).
export default function robots(): MetadataRoute.Robots {
  if (process.env.ALLOW_INDEXING === "true") return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account"] } };
  return { rules: { userAgent: "*", disallow: "/" } };
}
