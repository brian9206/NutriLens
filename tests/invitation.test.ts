import { describe, expect, it } from "vitest";
import {
  createInvitationGrant,
  INVITATION_GRANT_TTL_SECONDS,
  isInvitationCodeValid,
  verifyInvitationGrant,
} from "@/lib/auth/invitation";

const SECRET = "test-secret-not-used-in-production";
const NOW = 1_800_000_000_000;

describe("invitation code comparison", () => {
  it("accepts the configured code", () => {
    expect(isInvitationCodeValid("my_awesome_code", "my_awesome_code")).toBe(true);
  });

  it("trims whitespace around both sides", () => {
    expect(isInvitationCodeValid("  my_awesome_code \n", " my_awesome_code ")).toBe(true);
  });

  it("rejects wrong, empty, and differently-cased codes", () => {
    expect(isInvitationCodeValid("wrong", "my_awesome_code")).toBe(false);
    expect(isInvitationCodeValid("", "my_awesome_code")).toBe(false);
    expect(isInvitationCodeValid("MY_AWESOME_CODE", "my_awesome_code")).toBe(false);
  });

  it("fails closed when no code is configured", () => {
    expect(isInvitationCodeValid("anything", undefined)).toBe(false);
    expect(isInvitationCodeValid("anything", "")).toBe(false);
    expect(isInvitationCodeValid("", "")).toBe(false);
  });
});

describe("invitation grant", () => {
  it("verifies for the same email before it expires", () => {
    const grant = createInvitationGrant("user@example.com", SECRET, NOW);
    expect(verifyInvitationGrant("user@example.com", grant, SECRET, NOW)).toBe(true);
    expect(verifyInvitationGrant("USER@example.com", grant, SECRET, NOW + 1000)).toBe(true);
  });

  it("rejects a grant issued for another email or signed with another secret", () => {
    const grant = createInvitationGrant("user@example.com", SECRET, NOW);
    expect(verifyInvitationGrant("other@example.com", grant, SECRET, NOW)).toBe(false);
    expect(verifyInvitationGrant("user@example.com", grant, "another-secret", NOW)).toBe(false);
  });

  it("expires after the TTL", () => {
    const grant = createInvitationGrant("user@example.com", SECRET, NOW);
    const justBefore = NOW + INVITATION_GRANT_TTL_SECONDS * 1000 - 1;
    const atExpiry = NOW + INVITATION_GRANT_TTL_SECONDS * 1000;
    expect(verifyInvitationGrant("user@example.com", grant, SECRET, justBefore)).toBe(true);
    expect(verifyInvitationGrant("user@example.com", grant, SECRET, atExpiry)).toBe(false);
  });

  it("rejects tampered, empty, and malformed cookies", () => {
    const grant = createInvitationGrant("user@example.com", SECRET, NOW);
    const tampered = `${grant.slice(0, -1)}${grant.endsWith("0") ? "1" : "0"}`;
    expect(verifyInvitationGrant("user@example.com", tampered, SECRET, NOW)).toBe(false);
    expect(verifyInvitationGrant("user@example.com", undefined, SECRET, NOW)).toBe(false);
    expect(verifyInvitationGrant("user@example.com", "", SECRET, NOW)).toBe(false);
    expect(verifyInvitationGrant("user@example.com", "garbage", SECRET, NOW)).toBe(false);
    expect(verifyInvitationGrant("user@example.com", `${NOW + 1000}.`, SECRET, NOW)).toBe(false);
  });
});
