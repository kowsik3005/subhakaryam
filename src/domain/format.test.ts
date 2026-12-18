import { describe, expect, it } from "vitest";
import { amountWords } from "./format";

describe("amountWords", () => {
  it("says amounts the Indian way", () => {
    expect(amountWords(150500)).toBe("1 lakh 50 thousand 500 rupees");
    expect(amountWords(25000)).toBe("25 thousand rupees");
    expect(amountWords(12500000)).toBe("1 crore 25 lakh rupees");
    expect(amountWords(999)).toBe("999 rupees");
  });
  it("is empty for nothing", () => {
    expect(amountWords(0)).toBe("");
    expect(amountWords("")).toBe("");
    expect(amountWords(undefined)).toBe("");
  });
});
