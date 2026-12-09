import { describe, expect, it } from "vitest";
import { campaignSchema, newCampaign } from "./campaigns";
const draft = () => ({ ...newCampaign("product"), name: "Campaign" });
describe("campaign copies", () => {
  it("keeps old campaigns compatible and saves normalized copy addresses", () => {
    expect(campaignSchema.parse(draft()).cc).toEqual([]);
    const parsed = campaignSchema.parse({
      ...draft(),
      cc: [" Colleague@Example.com "],
      bcc: ["private@example.com"],
    });
    expect(parsed.cc).toEqual(["colleague@example.com"]);
    expect(parsed.bcc).toEqual(["private@example.com"]);
  });
  it("rejects malformed addresses and oversized lists before saving", () => {
    for (const cc of [
      ["bad"],
      Array.from({ length: 21 }, (_, i) => `person${i}@example.com`),
    ])
      expect(campaignSchema.safeParse({ ...draft(), cc }).success).toBe(false);
  });
});
