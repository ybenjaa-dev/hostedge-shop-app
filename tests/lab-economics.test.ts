import { describe, expect, it } from "vitest";
import { decide, parseEconomics, totals, unitMath, type Economics, type ResultRow } from "@/features/lab/economics";
import { parseRange, sniffVideo } from "@/features/lab/video";

// 200 sale, 60 product, 30 delivery, 5 packaging, 5 confirmation, 10 return (minor units)
const e: Economics = { sellPrice: 20000, productCost: 6000, shipping: 3000, packaging: 500, confirmationFee: 500, returnCost: 1000, confirmRate: 50, deliveryRate: 60 };
const row = (o: Partial<ResultRow>): ResultRow => ({ spend: 0, leads: 0, confirmed: 0, delivered: 0, returned: 0, revenue: 0, ...o });

describe("COD unit economics", () => {
  it("computes margin and both breakevens", () => {
    const m = unitMath(e);
    expect(m.margin).toBe(10000);
    // per lead: 0.5*0.6*10000 − 0.5*0.4*(1000+500+500) = 3000 − 400
    expect(m.breakevenCpl).toBe(2600);
    expect(m.breakevenCpa).toBe(8667);
  });
  it("never reports a negative breakeven and copes with zero rates", () => {
    const m = unitMath({ ...e, sellPrice: 1000, deliveryRate: 0 });
    expect(m.breakevenCpl).toBe(0);
    expect(m.breakevenCpa).toBe(0);
  });
  it("adds up results into CPL, CPA, ROAS and profit", () => {
    const t = totals([row({ spend: 10000, leads: 10, confirmed: 5, delivered: 3, returned: 1, revenue: 60000 })], e);
    expect(t.cpl).toBe(1000);
    expect(t.cpa).toBe(3333);
    expect(t.roas).toBe(6);
    expect(t.profit).toBe(60000 - 10000 - 3 * 9500 - 5 * 500 - 1500);
    expect(totals([], e).cpl).toBeNull();
  });
  it("applies the kill / keep / scale rules", () => {
    expect(decide([], { ...e, sellPrice: 0 }).title).toBe("Fix the numbers first");
    expect(decide([], { ...e, productCost: 0 }).title).toBe("Fix the numbers first");
    expect(decide([row({ spend: 5000, leads: 5 })], e).verdict).toBe("collect");
    expect(decide([row({ spend: 20000 })], e).verdict).toBe("kill");
    expect(decide([row({ spend: 25 * 1000, leads: 25 })], e).verdict).toBe("scale");
    expect(decide([row({ spend: 25 * 2600, leads: 25 })], e).verdict).toBe("keep");
    expect(decide([row({ spend: 25 * 4000, leads: 25 })], e).verdict).toBe("kill");
    // real rates (20 % delivery) override the optimistic plan
    expect(decide([row({ spend: 40 * 1000, leads: 40, confirmed: 20, delivered: 4, returned: 16 })], e).verdict).toBe("kill");
  });
  it("sanitises stored values", () => {
    expect(parseEconomics('{"sellPrice":-5,"confirmRate":300}')).toMatchObject({ sellPrice: 0, confirmRate: 100 });
    expect(parseEconomics("junk").deliveryRate).toBe(60);
  });
});

describe("lab video helpers", () => {
  it("recognises containers by their bytes", () => {
    const mp4 = new Uint8Array([0, 0, 0, 24, ...Buffer.from("ftypisom")]);
    expect(sniffVideo(mp4)?.ext).toBe("mp4");
    expect(sniffVideo(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]))?.ext).toBe("webm");
    expect(sniffVideo(new Uint8Array(Buffer.from("<html><script>")))).toBeNull();
  });
  it("resolves byte ranges", () => {
    expect(parseRange("bytes=0-1", 100)).toEqual({ offset: 0, length: 2 });
    expect(parseRange("bytes=90-", 100)).toEqual({ offset: 90, length: 10 });
    expect(parseRange("bytes=-10", 100)).toEqual({ offset: 90, length: 10 });
    expect(parseRange("bytes=200-", 100)).toBeNull();
    expect(parseRange(null, 100)).toBeNull();
  });
});
