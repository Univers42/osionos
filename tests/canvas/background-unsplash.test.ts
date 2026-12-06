/**
 * An Unsplash pick as a background (H3 HC16): only an images.unsplash.com photo with a named
 * author becomes one, and its credit links carry Unsplash's referral utm parameters.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { unsplashBackground, unsplashCreditLinks } from "@/features/backgrounds/model/unsplashBackground";

const asset = {
  id: "unsplash-Ab_9", label: "x", previewUrl: "p", credit: "Unsplash · Ada L",
  ref: "https://images.unsplash.com/photo-1?ixid=M3w&w=1800", author: "Ada L", authorUsername: "ada_l",
};

test("a hotlinkable Unsplash pick becomes a credited background", () => {
  assert.deepEqual(unsplashBackground(asset), {
    kind: "unsplash", id: "Ab_9", url: asset.ref, credit: { name: "Ada L", username: "ada_l" },
  });
});

test("a pick without an author handle, or not on images.unsplash.com, is refused", () => {
  assert.equal(unsplashBackground({ ...asset, authorUsername: undefined }), null);
  assert.equal(unsplashBackground({ ...asset, ref: "https://cdn.openverse.org/a.jpg" }), null);
});

test("credit links name the author and Unsplash with the referral parameters", () => {
  assert.deepEqual(unsplashCreditLinks({ name: "Ada L", username: "ada_l" }), {
    author: "https://unsplash.com/@ada_l?utm_source=osionos&utm_medium=referral",
    unsplash: "https://unsplash.com/?utm_source=osionos&utm_medium=referral",
  });
});
