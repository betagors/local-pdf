const ROOM_CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export function validateRoomCode(raw) {
  if (!raw || typeof raw !== "string") return null;
  const normalized = raw.trim().toUpperCase();
  return ROOM_CODE_RE.test(normalized) ? normalized : null;
}

export function parseRoomFromSearch(search) {
  if (!search) return null;
  const params = new URLSearchParams(search);
  return validateRoomCode(params.get("room"));
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

export class ChunkReceiver {
  constructor(offer) {
    this.transferId = offer.transferId;
    this.name = offer.name || "document.pdf";
    this.expectedSize = Number(offer.size) || 0;
    this.mime = offer.mime || "application/pdf";
    this.accepted = false;
    this.receivedBytes = 0;
    this.chunks = [];
  }

  accept() {
    this.accepted = true;
  }

  pushChunk(chunk) {
    if (!this.accepted) {
      throw new Error("Transfer has not been accepted");
    }
    const view = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    this.chunks.push(view);
    this.receivedBytes += view.byteLength;
    return this.receivedBytes;
  }

  complete() {
    if (!this.accepted) {
      throw new Error("Transfer was not accepted");
    }
    if (this.expectedSize > 0 && this.receivedBytes !== this.expectedSize) {
      throw new Error(
        `Size mismatch: expected ${this.expectedSize} bytes, got ${this.receivedBytes}`,
      );
    }
    return this.chunks;
  }
}
