import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isClosed, isPreviewHost, REOPENS_AT, staysOpen, timeLeft } from "./maintenance";

describe("maintenance page", () => {
  it("reopens at noon in India on 1 January 2027", () => {
    assert.equal(new Date(REOPENS_AT).toISOString(), "2027-01-01T06:30:00.000Z");
  });
  it("counts down and stops at zero", () => {
    assert.deepEqual(timeLeft(Date.parse("2026-12-23T12:00:00+05:30")), { days: 9, hours: 0, minutes: 0, seconds: 0 });
    assert.deepEqual(timeLeft(REOPENS_AT - 90_061_000), { days: 1, hours: 1, minutes: 1, seconds: 1 });
    assert.equal(timeLeft(REOPENS_AT), null);
    assert.equal(timeLeft(REOPENS_AT + 5000), null);
  });
  it("opens by itself at noon and not a second before", () => {
    assert.deepEqual([REOPENS_AT - 1000, REOPENS_AT - 1, REOPENS_AT, REOPENS_AT + 86_400_000].map(isClosed), [true, true, false, false]);
  });
  it("keeps only the admin pages open", () => {
    assert.deepEqual(["/admin", "/auth", "/reset-password", "/", "/table", "/teams/chelsea/squad", "/administrator"].map(staysOpen), [true, true, true, false, false, false, false]);
  });
  it("covers the public address but not the Lovable preview", () => {
    assert.equal(isPreviewHost("bhoojafootyleague.lovable.app"), false);
    assert.equal(isPreviewHost("id-preview--3854a8f1-61aa-473e-be2f-45eb419ac7f9.lovable.app"), true);
    assert.equal(isPreviewHost("example.com"), false);
    const id = "3854a8f1-61aa-473e-be2f-45eb419ac7f9";
    for (const host of [`id-preview-ab12cd34--${id}.lovable.app`, `project--${id}-dev.lovable.app`, `live--${id}.lovable.app`, `live--${id}-thr_ab1.lovable.app`, `${id}.lovableproject.com`]) assert.equal(isPreviewHost(host), true, host);
    for (const host of [`project--${id}.lovable.app`, `id-preview--${id}.example.com`, "preview--bhoojafootyleague.example.com"]) assert.equal(isPreviewHost(host), false, host);
  });
});
