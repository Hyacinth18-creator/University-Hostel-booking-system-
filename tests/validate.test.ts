import { describe, expect, it } from "vitest";
import {
  isNonEmptyString,
  isPositiveInt,
  isValidPhone,
  normalizeKenyanPhone,
  sanitizeRegNo,
} from "../lib/validate.js";

describe("Kenyan phone normalization & validation", () => {
  it("normalizes 07xx, 01xx, +254xx, and 254xx formats", () => {
    expect(normalizeKenyanPhone("0712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("0112 345 678")).toBe("254112345678");
    expect(normalizeKenyanPhone("+254 712-345-678")).toBe("254712345678");
    expect(normalizeKenyanPhone("254712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("712345678")).toBe("254712345678");
  });

  it("rejects invalid or non-Kenyan mobile numbers", () => {
    expect(normalizeKenyanPhone("0812345678")).toBeNull();
    expect(normalizeKenyanPhone("25471234567")).toBeNull();
    expect(normalizeKenyanPhone("2547123456789")).toBeNull();
    expect(normalizeKenyanPhone("abc")).toBeNull();
    expect(isValidPhone("0712345678")).toBe(false);
    expect(isValidPhone("254712345678")).toBe(true);
  });
});

describe("General validators", () => {
  it("validates positive integers and strings", () => {
    expect(isPositiveInt(1)).toBe(true);
    expect(isPositiveInt(0)).toBe(false);
    expect(isPositiveInt(-5)).toBe(false);
    expect(isPositiveInt(1.5)).toBe(false);
    expect(isNonEmptyString("  Amina  ", 2, 120)).toBe(true);
    expect(isNonEmptyString(" ", 2, 120)).toBe(false);
  });

  it("sanitizes Kisii University registration numbers", () => {
    expect(sanitizeRegNo(" in14/00123/23 ")).toBe("IN14/00123/23");
    expect(sanitizeRegNo("")).toBeNull();
    expect(sanitizeRegNo("bad;drop table")).toBeNull();
  });
});
