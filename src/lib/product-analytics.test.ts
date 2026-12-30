import { describe, it, expect, beforeEach } from "vitest";
import { trackProductEvent, getProductEvents } from "@/lib/product-analytics";

class MemoryStorage {
  private store = new Map<string, string>();
  clear() { this.store.clear(); }
  getItem(key: string) { return this.store.get(key) ?? null; }
  setItem(key: string, value: string) { this.store.set(key, value); }
  removeItem(key: string) { this.store.delete(key); }
  key(index: number) { return Array.from(this.store.keys())[index] ?? null; }
  get length() { return this.store.size; }
}

describe("product analytics", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: new MemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it("stores a product event for the beta cohort", () => {
    trackProductEvent("first_value_action_viewed", { route: "/focus" });

    const events = getProductEvents();
    expect(events.length).toBe(1);
    expect(events[0].event).toBe("first_value_action_viewed");
    expect(events[0].payload.route).toBe("/focus");
  });
});
