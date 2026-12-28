import { describe, expect, it } from "vitest";
import { readPicture } from "../../src/lib/mcoimg";
import { coffee3, coffee4 } from "../fixtures/mcoimg";
import cases from "../fixtures/mcoimg-v4.json";
import { base91Decode, base91Encode } from "../../third_party/mcoimg/base91";
import { V4DecodeBudget } from "../../third_party/mcoimg/v4/budget";
import { MCO_V4_DEFAULT_LIMITS as limits } from "../../third_party/mcoimg/v4/constants";

describe("MCOimg interoperability", () => {
  it("reads the same coffee design as a master8 grid or a mixed document", () => {
    const v3 = readPicture(coffee3);
    const v4 = readPicture(coffee4);
    expect(v3?.format).toBe("im3");
    expect(v4?.format).toBe("im4");
    if (v3?.format !== "im3" || v4?.format !== "im4") throw new Error("missing coffee");
    expect(v3.image.pixels.join("")).toBe([
      "0000000010000000",
      "0000010100010000",
      "0000100010100000",
      "0000010100010000",
      "0000000000000000",
      "0022222222222000",
      "0022222222222000",
      "0023333333332220",
      "0023033333332020",
      "0023033333332020",
      "0023033333332020",
      "0023333333332220",
      "0023333333332000",
      "0002222222220000",
      "0111111111111110",
      "0000000000000000",
    ].join(""));
    expect(v4.image.width).toBe(16);
    expect(v4.image.height).toBe(16);
    expect(v4.image.paletteProfile).toBe(v3.image.paletteProfile);
    expect(readPicture(" \n" + coffee4 + "\t")).toBe(v4);
    expect(readPicture("im4:uWkW/C[h!GitSXy+A+cA")?.caption).toBe("Hello mesh");
  });

  it("accepts the dimension boundary", () => {
    expect(readPicture("im3:2n1(VLCA")?.image).toMatchObject({ width: 256, height: 256 });
  });

  it.each([
    "", "im3:", "IM3:" + coffee3.slice(4), "IM4:" + coffee4.slice(4),
    "prefix " + coffee3, coffee3 + " suffix", coffee3 + "\n" + coffee4, "im3:AAAA'AAAA",
    "im3:1n1(VLCA", "im3:g/LAAA0|GA", "im4:%%%", "im3:" + "a".repeat(509),
    coffee3.slice(0, -4), coffee3 + "A", coffee4.slice(0, -4), coffee4 + "AA",
  ])("returns plain text for malformed or mixed content %#", (text) => {
    expect(readPicture(text)).toBeNull();
  });

  it("rejects an ambiguous Base91 tail even when the decoded bytes agree", () => {
    const text = coffee4.slice(4);
    const changed = text.slice(0, -1) + "Q";
    expect(base91Encode(base91Decode(changed))).toBe(text);
    expect(readPicture("im4:" + changed)).toBeNull();
  });

  // Compact cases from MeshMonitor's v4-reference-fixtures.json, including invalid encodings.
  it.each(cases as [string, number, number][])("checks v4 reference case %#", (text, width, height) => {
    const value = readPicture(text);
    if (width === 0) expect(value).toBeNull();
    else expect([value?.image.width, value?.image.height]).toEqual([width, height]);
  });

  it("bounds repeat expansion, nesting, raster work, paths and text", () => {
    for (const [key, max] of [
      ["figures", limits.maxFigures], ["points", limits.maxPathPoints],
      ["rasterLayers", limits.maxRasterLayers], ["rasterPixels", limits.maxRasterPixels],
      ["textCodePoints", limits.maxTextCodePoints],
    ] as const) {
      const budget = new V4DecodeBudget(limits);
      budget.charge({ [key]: max });
      expect(() => budget.charge({ [key]: 1 })).toThrow();
    }
    const budget = new V4DecodeBudget(limits);
    for (let i = 0; i < limits.maxGroupDepth; i++) budget.enterGroup();
    expect(() => budget.enterGroup()).toThrow();
  });
});
