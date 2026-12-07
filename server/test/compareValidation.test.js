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
    }), original, updated), /quote a sentence from the updated requirements/);
    assert.throws(() => validateComparison(comparison(), original, updated, ["Not in updated text."]), /exactly match/);
    assert.throws(() => validateComparison(comparison({
        impactAssessment: { developmentComplexity: estimate("Medium") }
    }), original, updated), /timeline estimate/);
});
