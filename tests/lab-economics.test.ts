import { describe, expect, it } from "vitest";
import { decide, parseEconomics, totals, unitMath, type Economics, type ResultRow } from "@/features/lab/economics";
import { parseRange, sniffVideo } from "@/features/lab/video";

// 200 sale, 60 product, 30 delivery, 5 packaging, 5 confirmation, 10 return (minor units)
const e: Economics = { sellPrice: 20000, productCost: 6000, shipping: 3000, packaging: 500, confirmationFee: 500, returnCost: 1000, confirmRate: 50, deliveryRate: 60, cpl: 0, otherCosts: [] };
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

import { funnel, leadsForProfit, planVerdict, priceWhatIf, requirements, scenarios } from "@/features/lab/economics";

describe("economics planning helpers", () => {
  const e: Economics = { sellPrice: 24900, productCost: 7500, shipping: 3500, packaging: 500, confirmationFee: 1000, returnCost: 1500, confirmRate: 60, deliveryRate: 65, cpl: 2000, otherCosts: [] };
  const withOther: Economics = { ...e, otherCosts: [{ name: "fee", amount: 100, basis: "lead" }, { name: "call", amount: 200, basis: "confirmed" }, { name: "cod", amount: 300, basis: "delivered" }, { name: "samples", amount: 30000, basis: "fixed" }] };
  it("funnel agrees with unit math, other costs and ads included", () => {
    for (const x of [e, withOther]) {
      const f = funnel(x, 1000, 0);
      const fixed = x.otherCosts.reduce((n, c) => n + (c.basis === "fixed" ? c.amount : 0), 0);
      expect(Math.abs((f.profit + fixed) / 1000 - unitMath(x).breakevenCpl)).toBeLessThanOrEqual(1);
    }
    expect(funnel(e, 100).ads).toBe(200_000);
    expect(funnel(withOther, 100).other).toBe(10_000 + 12_000 + 11_700 + 30_000);
  });
  it("parses and keeps other costs", () => {
    const parsed = parseEconomics(JSON.stringify({ ...withOther, otherCosts: [...withOther.otherCosts, { name: "bad", amount: -1, basis: "lead" }, { name: "bad", amount: 1, basis: "nope" }] }));
    expect(parsed.otherCosts).toHaveLength(4);
  });
  it("orders scenarios and prices", () => {
    const [low, mid, high] = scenarios(e);
    expect(low!.funnel.profit).toBeLessThan(mid!.funnel.profit);
    expect(mid!.funnel.profit).toBeLessThan(high!.funnel.profit);
    expect(priceWhatIf(e)[2]!.sellPrice).toBe(24900);
  });
  it("says what it takes to break even and reach a target", () => {
    const need = requirements(e);
    expect(Math.abs(funnel({ ...e, sellPrice: need.minPrice! }, 1000).profit)).toBeLessThan(1000);
    expect(need.minDeliveryRate).toBeLessThan(e.deliveryRate);
    const goal = leadsForProfit(withOther, 100_000)!;
    expect(funnel(withOther, goal.leads).profit).toBeGreaterThanOrEqual(99_000);
    expect(leadsForProfit({ ...e, cpl: 100_000 }, 1)).toBeNull();
  });
  it("gives a Good / Borderline / Not good verdict", () => {
    expect(planVerdict({ ...e, productCost: 0 }).tone).toBe("empty");
    expect(planVerdict({ ...e, productCost: 30000 }).title).toBe("Not good");
    expect(planVerdict({ ...e, cpl: unitMath(e).breakevenCpl + 1 }).title).toBe("Not good");
    expect(planVerdict({ ...e, cpl: 0 }).title).toBe("Borderline");
    expect(planVerdict({ ...e, cpl: Math.round(unitMath(e).breakevenCpl * 0.9) }).title).toBe("Borderline");
    expect(planVerdict(e).title).toBe("Good");
  });
});
