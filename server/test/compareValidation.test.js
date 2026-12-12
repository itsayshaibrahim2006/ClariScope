const test = require("node:test");
const assert = require("node:assert/strict");
const { validateComparison } = require("../services/compareService");
const { AIResponseError } = require("../services/analysisValidation");

const original = [
    "Customers can create an account.",
    "Customers can browse a product catalog.",
    "Customers can cancel orders.",
    "Administrators can view sales reports."
].join(" ");

const updated = [
    "Customers can create an account.",
    "Customers can browse a product catalog.",
    "Customers can cancel orders within 24 hours.",
    "Customers can purchase a product.",
    "Customers can download a CSV export."
].join(" ");

function estimate(estimateText, confidence = "medium") {
    return { estimate: estimateText, rationale: "Based on the stated requirement delta.", confidence };
}

function comparison(overrides = {}) {
    return {
        added: [
            {
                text: "Customers can purchase a product.",
                note: "Adds a transaction flow.",
                likelyScopeCreep: true,
                scopeReason: "Purchasing adds a new capability beyond browsing.",
                severity: "high"
            },
            {
                text: "Customers can download a CSV export.",
                note: "",
                likelyScopeCreep: true,
                scopeReason: "A new export capability.",
                severity: "medium"
            }
        ],
        removed: [{ text: "Administrators can view sales reports.", note: "Removed from the revision." }],
        modified: [{
            before: "Customers can cancel orders.",
            after: "Customers can cancel orders within 24 hours.",
            explanation: "Adds a cancellation window.",
            likelyScopeCreep: true,
            scopeReason: "The changed rule introduces new business logic.",
            severity: "medium"
        }],
        unchanged: [
            { text: "Customers can create an account." },
            { text: "Customers can browse a product catalog." }
        ],
        impactAssessment: {
            developmentComplexity: estimate("Medium"),
            timeline: estimate("Cannot be estimated without team size and schedule.", "low"),
            cost: estimate("Cannot be estimated without rates and currency.", "low"),
            resources: estimate("A developer and QA review may be needed."),
            testing: estimate("Add transaction and cancellation-window test cases.")
        },
        recommendations: [{
            action: "Confirm the transaction rules with the client.",
            reason: "Payment and cancellation details affect implementation.",
            priority: "high"
        }],
        ...overrides
    };
}

test("validates source evidence, impact estimates, recommendations, and scope review state", () => {
    const result = validateComparison(
        comparison(),
        original,
        updated,
        ["Customers can download a CSV export."]
    );

    assert.equal(result.added[0].scopeStatus, "potential_scope_creep");
    assert.equal(result.added[1].scopeStatus, "approved_change");
    assert.equal(result.added[1].likelyScopeCreep, false);
    assert.equal(result.modified[0].evidenceStatus, "verified");
    assert.equal(result.scopeSummary.potentialScopeCreepCount, 2);
    assert.equal(result.scopeSummary.approvedChangeCount, 1);
    assert.equal(result.impactAssessment.estimateDisclaimer.includes("not verified facts"), true);
    assert.equal(result.recommendations[0].reviewStatus, "pending");
    assert.equal(result.reviewStatus, "pending");
});

test("rejects malformed, unsupported, or unapproved sentence evidence", () => {
    assert.throws(() => validateComparison({}, original, updated), AIResponseError);
    assert.throws(() => validateComparison(comparison({
        added: [{ ...comparison().added[0], text: "An invented feature." }]
    }), original, updated), /quote a new text span from the updated requirements/);
    assert.throws(() => validateComparison(comparison(), original, updated, ["Not in updated text."]), /exactly match/);
    assert.throws(() => validateComparison(comparison({
        impactAssessment: { developmentComplexity: estimate("Medium") }
    }), original, updated), /timeline estimate/);
});

test("classifies atomic changes and unchanged clauses inside compound sentences", () => {
    const bookstoreOriginal = [
        "Build an online bookstore website.",
        "Customers should browse books, search by title, add books to their cart, and make online payments.",
        "The website should send order confirmation emails.",
        "Admins should manage inventory."
    ].join(" ");
    const bookstoreUpdated = [
        "Build an online bookstore website.",
        "Customers should browse books, search by title and author, add books to their cart, and make online payments.",
        "The website should send order confirmation emails and SMS notifications.",
        "Admins should manage inventory."
    ].join(" ");
    const result = validateComparison({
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
        impactAssessment: comparison().impactAssessment,
        recommendations: comparison().recommendations
    }, bookstoreOriginal, bookstoreUpdated);

    assert.deepEqual(result.added.map((item) => item.text), ["SMS notifications"]);
    assert.deepEqual(result.removed, []);
    assert.deepEqual(result.modified.map(({ before, after }) => ({ before, after })), [{
        before: "search by title",
        after: "search by title and author"
    }]);
    assert.deepEqual(result.unchanged.map((item) => item.text), [
        "Build an online bookstore website",
        "Customers should browse books",
        "add books to their cart",
        "make online payments",
        "order confirmation emails",
        "Admins should manage inventory"
    ]);
    assert.ok([
        ...result.added,
        ...result.modified,
        ...result.unchanged
    ].every((item) => item.evidenceStatus === "verified"));
});

test("does not accept a partial word as verified comparison evidence", () => {
    assert.throws(() => validateComparison(comparison({
        added: [{ ...comparison().added[0], text: "book" }]
    }), original, updated), /quote a new text span/);
});
