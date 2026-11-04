import { test } from "node:test";
import assert from "node:assert/strict";
import { imageExtension, privacyProblem } from "./logic";

test("image type comes from the file bytes", () => {
  assert.equal(imageExtension(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), "jpg");
  assert.equal(imageExtension(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), "png");
  assert.equal(imageExtension(Buffer.from("RIFF\0\0\0\0WEBPVP8 ", "ascii")), "webp");
  assert.equal(imageExtension(Buffer.from("%PDF-1.7", "ascii")), null);
  assert.equal(imageExtension(Buffer.alloc(0)), null);
});

test("faces without blur are refused; no faces or blurred faces are fine", () => {
  assert.match(privacyProblem(2, false) ?? "", /not blurred/);
  assert.equal(privacyProblem(2, true), null);
  assert.equal(privacyProblem(0, false), null);
});
