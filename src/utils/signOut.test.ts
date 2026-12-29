import { APOLLO_CACHE_KEY, clearUserData } from "./signOut";

describe("clearUserData", () => {
  beforeEach(() => localStorage.clear());

  it("clears the Apollo cache in memory and in storage, and per-account flags", async () => {
    localStorage.setItem(APOLLO_CACHE_KEY, '{"ROOT_QUERY":{"me":{"email":"someone@example.com"}}}');
    localStorage.setItem("publicCollectionAcknowledged:abc123", "1");
    localStorage.setItem("color-mode", "dark");
    localStorage.setItem("apollo-cache-ts", "123");
    const clearStore = jest.fn().mockResolvedValue([]);

    clearUserData({ clearStore });

    expect(clearStore).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(APOLLO_CACHE_KEY)).toBeNull();
    expect(localStorage.getItem("publicCollectionAcknowledged:abc123")).toBeNull();
    // Settings that aren't about the account stay.
    expect(localStorage.getItem("color-mode")).toBe("dark");
    expect(localStorage.getItem("apollo-cache-ts")).toBe("123");
  });

  it("doesn't throw if clearing the in-memory cache fails", async () => {
    const clearStore = jest.fn().mockRejectedValue(new Error("in flight"));
    expect(() => clearUserData({ clearStore })).not.toThrow();
    await Promise.resolve();
  });
});
