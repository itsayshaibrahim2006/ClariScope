const test = require("node:test");
const assert = require("node:assert/strict");

const groqClient = require("../services/groqClient");
const originalGetGroqClient = groqClient.getGroqClient;
let capturedRequest;

const original = [
    "Build an online bookstore website.",
    "Customers should browse books, search by title, add books to their cart, and make online payments.",
    "The website should send order confirmation emails.",
    "Admins should manage inventory."
].join(" ");
const updated = [
    "Build an online bookstore website.",
    "Customers should browse books, search by title and author, add books to their cart, and make online payments.",
    "The website should send order confirmation emails and SMS notifications.",
    "Admins should manage inventory."
].join(" ");
const response = {
    added: [{
        text: "SMS notifications",
        note: "",
        likelyScopeCreep: true,
        scopeReason: "SMS adds a new notification channel.",
        severity: "medium"
    }],
    removed: [],
    modified: [{
        before: "search by title",
        after: "search by title and author",
        explanation: "Search now includes author.",
        likelyScopeCreep: true,
        scopeReason: "Author search expands the search capability.",
        severity: "low"
    }],
    unchanged: [
        { text: "Build an online bookstore website" },
        { text: "Customers should browse books" },
        { text: "add books to their cart" },
        { text: "make online payments" },
        { text: "order confirmation emails" },
        { text: "Admins should manage inventory" }
    ],
    impactAssessment: {
        developmentComplexity: { estimate: "Low", rationale: "One additional notification channel.", confidence: "medium" },
        timeline: { estimate: "Cannot be determined from the briefs.", rationale: "No team or schedule details were provided.", confidence: "low" },
        cost: { estimate: "Cannot be determined from the briefs.", rationale: "No currency or rate details were provided.", confidence: "low" },
        resources: { estimate: "SMS provider details need confirmation.", rationale: "A provider integration may be required.", confidence: "low" },
        testing: { estimate: "Test email and SMS delivery separately.", rationale: "Both notification channels need coverage.", confidence: "medium" }
    },
    recommendations: [{
        action: "Confirm the SMS provider and consent requirements.",
        reason: "Provider and consent rules affect implementation.",
        priority: "high"
    }]
};

groqClient.getGroqClient = () => ({
    chat: {
        completions: {
            create: async (request) => {
                capturedRequest = request;
                return { choices: [{ message: { content: JSON.stringify(response) } }] };
            }
        }
    }
});
const servicePath = require.resolve("../services/compareService");
delete require.cache[servicePath];
const { compareRequirements } = require("../services/compareService");
groqClient.getGroqClient = originalGetGroqClient;

test("asks Groq for atomic clause changes and validates exact source spans", async () => {
    const result = await compareRequirements(original, updated);
    const systemPrompt = capturedRequest.messages.find((message) => message.role === "system").content;
    const userPrompt = JSON.parse(capturedRequest.messages.find((message) => message.role === "user").content);

    assert.equal(capturedRequest.model, "openai/gpt-oss-120b");
    assert.deepEqual(userPrompt, { original, updated, approvedChanges: [] });
    assert.match(systemPrompt, /atomic requirement clauses/);
    assert.match(systemPrompt, /exact contiguous text span/);
    assert.deepEqual(result.added.map((item) => item.text), ["SMS notifications"]);
    assert.deepEqual(result.removed, []);
    assert.deepEqual(result.modified.map(({ before, after }) => ({ before, after })), [{
        before: "search by title",
        after: "search by title and author"
    }]);
    assert.equal(result.unchanged.length, 6);
});
