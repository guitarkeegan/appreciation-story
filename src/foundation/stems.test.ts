import { describe, expect, it } from "vitest";
import { creditOf, type StemSet } from "./stems";

const set = (over: Partial<StemSet>): StemSet => ({
  title: "A set",
  credit: "",
  licence: "",
  seconds: 30,
  barStarts: [0],
  tracks: [],
  ...over,
});

describe("creditOf", () => {
  it("gives nothing for a set with no credit", () => {
    expect(creditOf(set({ credit: "  ", licence: "Some licence" }))).toBeUndefined();
  });

  it("gives the credit, the licence and where to read it", () => {
    const credit = creditOf(
      set({ credit: " A song by a band. ", licence: "CC BY", licenceUrl: "https://example.org/by" }),
    );
    expect(credit).toEqual({ text: "A song by a band.", licence: "CC BY", licenceUrl: "https://example.org/by" });
  });

  it("drops an address that is not a web address, so it is never made a link", () => {
    expect(
      creditOf(set({ credit: "A song.", licence: "CC BY", licenceUrl: "javascript:alert(1)" }))?.licenceUrl,
    ).toBeUndefined();
  });

  it("survives a description file with the fields missing", () => {
    expect(creditOf({ seconds: 30, tracks: [] } as unknown as StemSet)).toBeUndefined();
  });
});
