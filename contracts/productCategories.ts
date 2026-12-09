import { SHOPIFY_CATEGORY_ROWS } from "./productCategoryTaxonomy";

/**
 * Product categories, shared by the API (validation) and the web app (picker, labels, filters).
 *
 * Two parts:
 *  - POPULAR: what campus reps mostly sell. Mostly services (fintech, airtime, insurance, housing...),
 *    which product taxonomies barely cover. The first six ids predate this list and are stored on
 *    existing products, so never rename them.
 *  - Shopify's Standard Product Taxonomy (top three levels), ids "shopify:<id>", for physical goods.
 */
export type ProductCategory = {
  id: string;
  label: string;
  /** Where it sits, e.g. "Electronics > Computers". "Popular" for our own list. */
  group: string;
  popular: boolean;
  /** Extra words people may type when searching. */
  keywords: string;
};

export const POPULAR_GROUP = "Popular on KampusForce";
export const DEFAULT_PRODUCT_CATEGORY = "other";

const POPULAR: Array<[id: string, label: string, keywords: string]> = [
  ["fintech", "Payments & fintech apps", "fintech wallet transfer pos payment app money mobile money"],
  ["kf_banking", "Bank & savings accounts", "bank account savings deposit neobank digital bank"],
  ["micro_insurance", "Insurance", "micro-insurance cover health life device insurance premium"],
  ["airtime_data", "Airtime & data", "airtime data bundle recharge mtn glo airtel 9mobile telecom"],
  ["kf_internet", "Internet & Wi-Fi", "internet wifi broadband router mifi fibre"],
  ["kf_bills", "Electricity, TV & bills", "electricity prepaid meter dstv gotv cable tv utility bills"],
  ["devices", "Phones & gadgets", "devices phone smartphone laptop tablet accessories gadgets electronics"],
  ["edtech", "Courses & edtech", "edtech course learning tutoring exam jamb waec online class"],
  ["kf_business_tools", "Business tools & software", "software saas shop store online store business app merchant oak pos"],
  ["kf_food_delivery", "Food & delivery", "food delivery restaurant meals groceries chops"],
  ["kf_rides", "Rides & transport", "ride hailing taxi bike transport bus logistics"],
  ["kf_travel", "Travel & flights", "travel flight hotel booking trip visa"],
  ["kf_housing", "Hostels & housing", "hostel housing accommodation rent apartment lodge"],
  ["kf_events", "Events & tickets", "events tickets concert party show"],
  ["kf_streaming", "Streaming & subscriptions", "streaming subscription music video netflix spotify membership"],
  ["kf_jobs", "Jobs, gigs & internships", "jobs gigs internship work freelance recruitment"],
  ["kf_health", "Health & telemedicine", "health telemedicine pharmacy doctor clinic wellness"],
  ["kf_fashion_beauty", "Fashion & beauty", "fashion clothes shoes beauty makeup hair skincare"],
  [DEFAULT_PRODUCT_CATEGORY, "Other", "other miscellaneous"],
];

export const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  ...POPULAR.map(([id, label, keywords]) => ({ id, label, group: POPULAR_GROUP, popular: true, keywords })),
  ...SHOPIFY_CATEGORY_ROWS.map(([id, label, parent]) => ({ id, label, group: parent, popular: false, keywords: "" })),
];

const byId = new Map(PRODUCT_CATEGORIES.map((category) => [category.id, category]));

export function isProductCategory(id: string): boolean {
  return byId.has(id);
}

export function getProductCategory(id: string): ProductCategory | undefined {
  return byId.get(id);
}

/** Short name for tags and tables. Falls back to the raw id so nothing ever shows blank. */
export function productCategoryLabel(id: string): string {
  return byId.get(id)?.label ?? id.replaceAll("_", " ");
}

/** Full name for pickers, e.g. "Electronics › Computers › Laptops". */
export function productCategoryPath(id: string): string {
  const category = byId.get(id);
  if (!category) return productCategoryLabel(id);
  if (category.popular || !category.group) return category.label;
  return `${category.group.replaceAll(" > ", " › ")} › ${category.label}`;
}

const normalise = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

const searchIndex = PRODUCT_CATEGORIES.map((category) => ({
  category,
  label: normalise(category.label),
  haystack: normalise(`${category.label} ${category.group} ${category.keywords}`),
}));

/**
 * Search the list. Every word typed must appear somewhere (name, parent groups or keywords).
 * Order: popular first, then names that start with the query, then names containing it, then the rest.
 * An empty query returns the popular list.
 */
export function searchProductCategories(query: string, limit = 50): ProductCategory[] {
  const q = normalise(query);
  if (!q) return PRODUCT_CATEGORIES.filter((category) => category.popular).slice(0, limit);
  const words = q.split(" ");
  const scored: Array<{ category: ProductCategory; score: number }> = [];
  for (const entry of searchIndex) {
    if (!words.every((word) => entry.haystack.includes(word))) continue;
    let score = 0;
    if (entry.category.popular) score += 100;
    if (entry.label === q) score += 60;
    else if (entry.label.startsWith(q)) score += 40;
    else if (entry.label.includes(q)) score += 25;
    else if (words.every((word) => entry.label.includes(word))) score += 15;
    // Prefer broader categories (fewer levels) when the match is otherwise equal.
    score -= entry.category.group ? entry.category.group.split(" > ").length : 0;
    scored.push({ category: entry.category, score });
  }
  scored.sort((a, b) => b.score - a.score || a.category.label.localeCompare(b.category.label));
  return scored.slice(0, limit).map((item) => item.category);
}
