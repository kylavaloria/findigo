/** What people come to do. Apps and listings each pick one. */
export const CATEGORIES = [
  { slug: "shop", name: "Shop", blurb: "Products from Stellar apps" },
  { slug: "book", name: "Book & reserve", blurb: "Tickets, rooms, appointments" },
  { slug: "services", name: "Get help", blurb: "People and teams for hire" },
  { slug: "learn", name: "Learn", blurb: "Courses, classes, guides" },
  { slug: "create", name: "Create & collect", blurb: "Art, music, digital goods" },
  { slug: "send-pay", name: "Send & pay", blurb: "Payments, remittances, bills" },
  { slug: "save", name: "Save & earn", blurb: "Savings, rewards, yield" },
  { slug: "play", name: "Play", blurb: "Games and fun" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

export function categoryName(slug: string): string {
  return CATEGORIES.find((c) => c.slug === slug)?.name ?? "Other";
}
