import jwt from "jsonwebtoken";
import { timingSafeEqual } from "node:crypto";

type MockBankTokenPayload = jwt.JwtPayload & { role: "MOCKBANK_OPERATOR" };

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function getSecret(): string {
  const secret = process.env.MOCKBANK_JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("MOCKBANK_CREDENTIALS_NOT_CONFIGURED");
  }
  return secret;
}

export function createMockBankToken(username: string, password: string): string {
  const expectedUsername = process.env.MOCKBANK_OPERATOR_USERNAME;
  const expectedPassword = process.env.MOCKBANK_OPERATOR_PASSWORD;
  if (!expectedUsername || !expectedPassword || !process.env.MOCKBANK_JWT_SECRET) {
    throw new Error("MOCKBANK_CREDENTIALS_NOT_CONFIGURED");
  }
  if (
    !safeEqual(username, expectedUsername) ||
    !safeEqual(password, expectedPassword)
  ) {
    throw new Error("MOCKBANK_INVALID_CREDENTIALS");
  }
  return jwt.sign({ role: "MOCKBANK_OPERATOR" }, getSecret(), { expiresIn: "8h" });
}

export function verifyMockBankToken(token: string): MockBankTokenPayload {
  if (!token) throw new Error("MOCKBANK_SESSION_INVALID");
  const payload = jwt.verify(token, getSecret());
  if (typeof payload === "string" || payload.role !== "MOCKBANK_OPERATOR") {
    throw new Error("MOCKBANK_SESSION_INVALID");
  }
  return payload as MockBankTokenPayload;
}
