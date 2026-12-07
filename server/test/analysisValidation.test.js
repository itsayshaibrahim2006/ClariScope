const test = require("node:test");
const assert = require("node:assert/strict");
const { AIResponseError, normalizeAnalysis, parseJsonObject } = require("../services/analysisValidation");

test("validates analysis shape, exact evidence, and rule-based vague terms", () => {
    const source = "Build a fast online store. Customers can purchase products.";
    const result = normalizeAnalysis({
        title: "Online store",
        brief: { overview: "An online store for customers." },
        extraction: {
            features: [{ text: "Customers can purchase products", source: "Customers can purchase products.", note: "" }],
            deliverables: [],
            constraints: [],
            nonFunctional: [{ text: "", source: "", note: "" }]
        },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        clarifications: [{ question: "What is the budget?", priority: "low", reason: "Cost affects scope." }],
        assumptions: [],
        dependencies: [],
        risks: []
    }, source);

    assert.equal(result.extraction.features[0].source, "Customers can purchase products.");
    assert.equal(result.extraction.nonFunctional.length, 0);
    assert.equal(result.traceability[0].evidenceStatus, "verified");
    assert.ok(result.vagueTerms.some((term) => term.term.toLowerCase() === "fast" && term.sentence === "Build a fast online store."));
    assert.equal(result.clarifications[0].priority, "high");
});

test("marks unsupported extracted sources instead of treating them as evidence", () => {
    const result = normalizeAnalysis({
        title: "Project",
        brief: { overview: "Summary." },
        extraction: { features: [{ text: "AI claim", source: "Not in the client text.", note: "" }], deliverables: [], constraints: [] },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        clarifications: [],
        assumptions: [],
        dependencies: [],
        risks: []
    }, "The client requests a simple website.");

    assert.equal(result.extraction.features[0].source, "");
    assert.match(result.extraction.features[0].note, /no exact supporting sentence/i);
});

test("rejects malformed or non-object provider responses", () => {
    assert.throws(() => parseJsonObject("{"), AIResponseError);
    assert.throws(() => parseJsonObject("[]"), AIResponseError);
    assert.throws(() => normalizeAnalysis({}, "some input"), AIResponseError);
});
