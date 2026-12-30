import { afterEach, describe, expect, it, vi } from "vitest";
import { newId, newStamp } from "./stamp";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("record stamps", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("makes unique UUIDs", () => {
    const ids = Array.from({ length: 500 }, newId);
    expect(new Set(ids).size).toBe(500);
    expect(ids.every((id) => UUID.test(id))).toBe(true);
  });

  it("makes valid UUIDs without randomUUID", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const ids = Array.from({ length: 500 }, newId);
    expect(new Set(ids).size).toBe(500);
    expect(ids.every((id) => UUID.test(id))).toBe(true);
  });

  it("starts with matching created and updated times", () => {
    expect(newStamp(42)).toMatchObject({ createdAt: 42, updatedAt: 42 });
  });
});
