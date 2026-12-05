// The product's identity in one place: every name, tagline and mark a person can see
// reads from here. Stored identifiers (osionos:* storage keys, --osio-* tokens, env names,
// the service-worker cache) are NOT brand: they live in users' browsers and never change
// with it. index.html and manifest.webmanifest are static copies, pinned to this module by
// tests/canvas/brand.test.ts.

export const BRAND = {
  /** Product name as displayed. */
  name: "ASAP",
  /** One line under the name: titles, the sign-in screen, the manifest. */
  tagline: "One place for everyday work",
  /** What it is, for descriptions and meta tags. */
  description: "Pages, chat and databases in one workspace.",
  /** The assistant's name wherever it speaks or is addressed. */
  assistantName: "Binocle",
  /** The mark: one SVG served from /public, used by the tab icon and <BrandMark />. */
  markUrl: "/favicon.svg",
} as const;

export const brandTitle = (page?: string): string => (page ? `${page} — ${BRAND.name}` : `${BRAND.name} — ${BRAND.tagline}`);
