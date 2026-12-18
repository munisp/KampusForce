import { describe, expect, it } from "vitest";
import { flutterwave, flutterwaveBaseUrl } from "./flutterwave";

describe("flutterwaveBaseUrl", () => {
  it("defaults to the real API and honours FLUTTERWAVE_BASE_URL without a trailing slash", () => {
    expect(flutterwaveBaseUrl({})).toBe("https://api.flutterwave.com/v3");
    expect(flutterwaveBaseUrl({ FLUTTERWAVE_BASE_URL: "http://hub:8090/apps/kampusforce/flutterwave/" })).toBe("http://hub:8090/apps/kampusforce/flutterwave");
  });

  it("sends calls to the configured base", async () => {
    const saved = { base: process.env.FLUTTERWAVE_BASE_URL, key: process.env.FLUTTERWAVE_SECRET_KEY };
    process.env.FLUTTERWAVE_BASE_URL = "http://hub.test/apps/kf/flutterwave";
    process.env.FLUTTERWAVE_SECRET_KEY = "FLWSECK_TEST-x";
    let url = "";
    const request = (async (u: string) => { url = u; return new Response(JSON.stringify({ status: "success", data: [] })); }) as unknown as typeof fetch;
    try {
      const res = await flutterwave("/banks/NG", {}, request);
      expect(res.ok).toBe(true);
      expect(url).toBe("http://hub.test/apps/kf/flutterwave/banks/NG");
    } finally {
      if (saved.base === undefined) delete process.env.FLUTTERWAVE_BASE_URL; else process.env.FLUTTERWAVE_BASE_URL = saved.base;
      if (saved.key === undefined) delete process.env.FLUTTERWAVE_SECRET_KEY; else process.env.FLUTTERWAVE_SECRET_KEY = saved.key;
    }
  });
});
