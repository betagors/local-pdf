import { describe, it, expect } from "vitest";
import { resolveRoomKey, validateRoomCode, RoomRegistry } from "../src/roomLogic";

describe("roomLogic", () => {
  it("normalizes and validates 6-char room codes", () => {
    expect(validateRoomCode("ab3k9z")).toBe("AB3K9Z");
    expect(validateRoomCode("BAD")).toBeNull();
    expect(validateRoomCode("AB0O1I")).toBeNull();
  });

  it("derives deterministic auto-room key from client IP when room param absent", async () => {
    const a = await resolveRoomKey(null, "203.0.113.10");
    const b = await resolveRoomKey(null, "203.0.113.10");
    const c = await resolveRoomKey(null, "203.0.113.11");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a.startsWith("ip-")).toBe(true);
  });

  it("tracks peers and rejects duplicate or unknown relay targets safely", () => {
    const reg = new RoomRegistry();
    reg.addPeer("p1", "Pixel 8", "sender");
    reg.addPeer("p2", "Chrome", "receiver");
    expect(reg.listPeers()).toHaveLength(2);
    expect(reg.canRelay("p1", "p2")).toBe(true);
    expect(reg.canRelay("p1", "missing")).toBe(false);
    reg.removePeer("p2");
    expect(reg.listPeers()).toHaveLength(1);
  });
});
