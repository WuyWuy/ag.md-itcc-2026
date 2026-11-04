// Pure CP3 checks (no database, no file system), unit-tested in logic.test.ts.

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** File type from the first bytes, not from the client's claimed MIME type. null = not an accepted image. */
export function imageExtension(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "png";
  }
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  return null;
}

/**
 * Privacy by design (V1 slide 6): faces are blurred on the phone. A photo the phone says has faces
 * but was not blurred is refused, so an unblurred face is never stored on the server.
 */
export function privacyProblem(facesDetected: number, blurred: boolean): string | null {
  if (facesDetected > 0 && !blurred) {
    return `${facesDetected} face(s) detected but the photo is not blurred. Blur on the phone and upload again.`;
  }
  return null;
}
