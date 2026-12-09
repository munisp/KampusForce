import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRODUCT_CATEGORY,
  PRODUCT_CATEGORIES,
  isProductCategory,
  productCategoryLabel,
  productCategoryPath,
  searchProductCategories,
} from "../../contracts/productCategories";

describe("product categories", () => {
  it("still accepts every id stored before the list grew", () => {
    for (const id of ["fintech", "airtime_data", "devices", "edtech", "micro_insurance", "other"]) expect(isProductCategory(id)).toBe(true);
    expect(isProductCategory(DEFAULT_PRODUCT_CATEGORY)).toBe(true);
  });

  it("has unique ids that fit the database column", () => {
    const ids = PRODUCT_CATEGORIES.map((category) => category.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids.map((id) => id.length))).toBeLessThanOrEqual(80);
    expect(ids.length).toBeGreaterThan(1500);
  });

  it("rejects made-up ids and branches we excluded", () => {
    expect(isProductCategory("weapons")).toBe(false);
    expect(isProductCategory("shopify:ma")).toBe(false); // Mature
    expect(isProductCategory("shopify:fb-3")).toBe(false); // Tobacco
    expect(isProductCategory("shopify:fb-4")).toBe(false); // Cannabis
    expect(PRODUCT_CATEGORIES.some((category) => /weapon/i.test(category.label) && !/toy/i.test(category.label))).toBe(false);
  });

  it("shows the popular list when nothing is typed", () => {
    const results = searchProductCategories("");
    expect(results.every((category) => category.popular)).toBe(true);
    expect(results.map((category) => category.id)).toContain("kf_business_tools");
  });

  it("finds categories by name, parent group and keyword", () => {
    expect(searchProductCategories("laptops").map((c) => c.id)).toContain("shopify:el-6-6");
    expect(searchProductCategories("computers laptops")[0]?.id).toBe("shopify:el-6-6");
    expect(searchProductCategories("hostel")[0]?.id).toBe("kf_housing");
    expect(searchProductCategories("mtn")[0]?.id).toBe("airtime_data");
    expect(searchProductCategories("Online store")[0]?.id).toBe("kf_business_tools");
    expect(searchProductCategories("SHOES").length).toBeGreaterThan(0);
    expect(searchProductCategories("zzzz-no-such-thing")).toEqual([]);
  });

  it("puts popular matches before taxonomy matches", () => {
    const results = searchProductCategories("phone");
    expect(results[0]?.id).toBe("devices");
  });

  it("labels known and unknown ids without going blank", () => {
    expect(productCategoryLabel("devices")).toBe("Phones & gadgets");
    expect(productCategoryPath("shopify:el-6-6")).toBe("Electronics › Computers › Laptops");
    expect(productCategoryLabel("legacy_thing")).toBe("legacy thing");
  });
});
