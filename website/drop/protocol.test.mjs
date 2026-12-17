import test from "node:test";
import assert from "node:assert/strict";
import { parseRoomFromSearch, ChunkReceiver } from "./protocol.js";

test("parseRoomFromSearch extracts valid 6-char room code", () => {
  assert.equal(parseRoomFromSearch("?room=ab3k9z"), "AB3K9Z");
  assert.equal(parseRoomFromSearch("?room=bad"), null);
  assert.equal(parseRoomFromSearch(""), null);
});

test("ChunkReceiver assembles binary chunks and verifies expected size", () => {
  const rx = new ChunkReceiver({ transferId: "t1", name: "doc.pdf", size: 8, mime: "application/pdf" });
  rx.accept();
  rx.pushChunk(new Uint8Array([1, 2, 3, 4]));
  rx.pushChunk(new Uint8Array([5, 6, 7, 8]));
  const blobParts = rx.complete();
  assert.equal(rx.receivedBytes, 8);
  assert.equal(blobParts.length, 2);
});

test("ChunkReceiver rejects chunks before accept and throws on size mismatch", () => {
  const rx = new ChunkReceiver({ transferId: "t2", name: "doc.pdf", size: 10, mime: "application/pdf" });
  assert.throws(() => rx.pushChunk(new Uint8Array([1, 2])));
  rx.accept();
  rx.pushChunk(new Uint8Array([1, 2]));
  assert.throws(() => rx.complete());
});
