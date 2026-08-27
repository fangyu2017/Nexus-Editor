import { describe, expect, it } from "vitest";
import { fuzzyFilter, fuzzyMatch } from "../src/index";

describe("fuzzyMatch", () => {
  it("matches an exact string with consecutive bonuses", () => {
    expect(fuzzyMatch("ab", "ab")).toEqual({ text: "ab", score: 48, positions: [0, 1] });
  });

  it("returns null when the query is not a subsequence", () => {
    expect(fuzzyMatch("xyz", "abc")).toBeNull();
  });

  it("returns null when the query is longer than the text", () => {
    expect(fuzzyMatch("abcd", "abc")).toBeNull();
  });

  it("matches an empty query against every text with no positions", () => {
    expect(fuzzyMatch("", "anything")).toEqual({ text: "anything", score: 0, positions: [] });
  });

  it("is case-insensitive by default", () => {
    const match = fuzzyMatch("HELLO", "Hello");
    expect(match).not.toBeNull();
    expect(match!.text).toBe("Hello");
    expect(match!.positions).toEqual([0, 1, 2, 3, 4]);
    expect(match!.score).toBeGreaterThan(0);
  });

  it("respects the caseSensitive option", () => {
    expect(fuzzyMatch("FB", "fooBar")).not.toBeNull();
    expect(fuzzyMatch("FB", "fooBar", { caseSensitive: true })).toBeNull();
    expect(fuzzyMatch("Bar", "fooBar", { caseSensitive: true })).not.toBeNull();
  });

  it("prefers consecutive matches over gapped matches", () => {
    const consecutive = fuzzyMatch("ab", "ab")!;
    const gapped = fuzzyMatch("ab", "a_b")!;
    expect(gapped.positions).toEqual([0, 2]);
    expect(consecutive.score).toBeGreaterThan(gapped.score);
  });

  it("backtracks to the earliest optimal alignment when several exist", () => {
    const match = fuzzyMatch("aa", "aaa")!;
    expect(match.positions).toEqual([0, 1]);
    expect(match.score).toBe(48);
  });

  it("rewards camelCase boundaries via backtracking", () => {
    const camel = fuzzyMatch("fb", "fooBar")!;
    expect(camel.positions).toEqual([0, 3]);
    expect(camel.score).toBeGreaterThan(fuzzyMatch("fb", "foobar")!.score);
  });
});

describe("fuzzyFilter", () => {
  it("ranks candidates by score, dropping non-matches", () => {
    const results = fuzzyFilter("ab", ["xaby", "zz", "ab", "a_b"]);
    expect(results.map((result) => result.text)).toEqual(["ab", "a_b", "xaby"]);
  });

  it("returns every candidate for an empty query", () => {
    const results = fuzzyFilter("", ["bb", "a", "ccc"]);
    expect(results.map((result) => result.text)).toEqual(["a", "bb", "ccc"]);
  });

  it("breaks score ties by length then lexicographic order", () => {
    const results = fuzzyFilter("a", ["ya", "xa"]);
    expect(results.map((result) => result.text)).toEqual(["xa", "ya"]);
  });

  it("ranks camelCase and word-boundary hits above plain scattered hits", () => {
    const results = fuzzyFilter("fb", ["foobar", "fooBar", "f o o b a r"]);
    expect(results.map((result) => result.text)).toEqual(["fooBar", "f o o b a r", "foobar"]);
  });

  it("preserves the original candidate text and returns matched positions", () => {
    const [result] = fuzzyFilter("FB", ["fooBar"]);
    expect(result.text).toBe("fooBar");
    expect(result.positions).toEqual([0, 3]);
  });

  it("honours the caseSensitive option", () => {
    expect(fuzzyFilter("FB", ["fooBar"], { caseSensitive: true })).toEqual([]);
    expect(fuzzyFilter("Bar", ["fooBar"], { caseSensitive: true }).map((r) => r.text)).toEqual([
      "fooBar"
    ]);
  });

  it("treats an empty candidate list as an empty result", () => {
    expect(fuzzyFilter("abc", [])).toEqual([]);
  });
});
