const test = require("node:test");
const assert = require("node:assert/strict");

const originalKey = process.env.GROQ_API_KEY;
process.env.GROQ_API_KEY = "";
const { getGroqClient, withGroqErrors } = require("../services/groqClient");

test("Groq configuration is checked when an AI action runs, not at server import", () => {
    assert.throws(
        () => getGroqClient(),
        (error) => error.statusCode === 503 && /GROQ_API_KEY/.test(error.message)
    );
    if (originalKey === undefined) {
        delete process.env.GROQ_API_KEY;
    } else {
        process.env.GROQ_API_KEY = originalKey;
    }
});

test("Groq rate limits and invalid credentials become safe actionable errors", async () => {
    await assert.rejects(
        withGroqErrors(() => Promise.reject(Object.assign(new Error("provider detail"), { status: 429 }))),
        (error) => error.statusCode === 429 && /rate limit/i.test(error.message) && !/provider detail/i.test(error.message)
    );
    await assert.rejects(
        withGroqErrors(() => Promise.reject(Object.assign(new Error("provider detail"), { status: 401 }))),
        (error) => error.statusCode === 503 && /GROQ_API_KEY/.test(error.message) && !/provider detail/i.test(error.message)
    );
});

test("Groq timeouts and provider outages become safe retryable errors", async () => {
    await assert.rejects(
        withGroqErrors(() => Promise.reject(Object.assign(new Error("provider detail"), { status: 408 }))),
        (error) => error.statusCode === 504 && /timed out/i.test(error.message) && !/provider detail/i.test(error.message)
    );
    await assert.rejects(
        withGroqErrors(() => Promise.reject(Object.assign(new Error("provider detail"), { status: 503 }))),
        (error) => error.statusCode === 503 && /temporarily unavailable/i.test(error.message) && !/provider detail/i.test(error.message)
    );
});
