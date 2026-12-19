import assert from "node:assert/strict";
import test from "node:test";
import { validateCommentBody, validateRegistrationBody } from "./validators.js";
import { consumeRateLimit, resetRateLimit } from "./rateLimit.js";

const taskId = "64b7f3a2c1d4e5f678901234";

test("accepts a trimmed comment tied to a task", () => {
  const result = validateCommentBody({ taskId, body: "  Looks good.  " });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { taskId, body: "Looks good." });
});

test("rejects an empty comment", () => {
  const result = validateCommentBody({ taskId, body: "   " });
  assert.equal(result.ok, false);
});

test("rejects a comment longer than 2000 characters", () => {
  const result = validateCommentBody({ taskId, body: "a".repeat(2001) });
  assert.equal(result.ok, false);
});

test("rejects a missing task id", () => {
  const result = validateCommentBody({ body: "Looks good." });
  assert.equal(result.ok, false);
});

test("normalizes a valid registration body", () => {
  const result = validateRegistrationBody({
    name: "  Owasi  ",
    email: "  Owasi@Example.COM ",
    password: "StrongPass123",
    photoURL: "https://example.com/avatar.png",
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    name: "Owasi",
    email: "owasi@example.com",
    password: "StrongPass123",
    photoURL: "https://example.com/avatar.png",
  });
});

test("rejects an invalid registration email", () => {
  const result = validateRegistrationBody({
    name: "Owasi",
    email: "not-an-email",
    password: "StrongPass123",
  });
  assert.equal(result.ok, false);
});

test("rejects a short registration password", () => {
  const result = validateRegistrationBody({
    name: "Owasi",
    email: "owasi@example.com",
    password: "short",
  });
  assert.equal(result.ok, false);
});

test("rate limit blocks requests after the configured limit", () => {
  const key = "test:registration";
  resetRateLimit(key);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.equal(
      consumeRateLimit(key, { limit: 3, windowMs: 60_000 }).allowed,
      true,
    );
  }

  assert.equal(
    consumeRateLimit(key, { limit: 3, windowMs: 60_000 }).allowed,
    false,
  );
  resetRateLimit(key);
});
