/** Detect a video container from its first bytes (never trust the sent MIME type). Pure. */
export function sniffVideo(b: Uint8Array): { ext: "mp4" | "mov" | "webm"; type: string } | null {
  if (b.length < 12) return null;
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", type: "video/webm" };
  if (String.fromCharCode(...b.subarray(4, 8)) === "ftyp") {
    return String.fromCharCode(...b.subarray(8, 12)) === "qt  " ? { ext: "mov", type: "video/quicktime" } : { ext: "mp4", type: "video/mp4" };
  }
  return null;
}

/** A single `Range: bytes=a-b` header resolved against the file size; null when absent or unusable. */
export function parseRange(header: string | null, size: number): { offset: number; length: number } | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start >= 0 && start <= end && start < size ? { offset: start, length: end - start + 1 } : null;
}
