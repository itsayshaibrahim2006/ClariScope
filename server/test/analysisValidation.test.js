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
        clarifications: [{ question: "What is the budget?", priority: "high", reason: "The budget may limit the required delivery scope." }],
        assumptions: [],
        dependencies: [],
        risks: []
    }, source);

    assert.equal(result.extraction.features[0].source, "Customers can purchase products.");
    assert.equal(result.extraction.nonFunctional.length, 0);
    assert.equal(result.traceability[0].evidenceStatus, "verified");
    assert.ok(result.vagueTerms.some((term) => term.term.toLowerCase() === "fast" && term.sentence === "Build a fast online store."));
    assert.equal(result.clarifications[0].priority, "high");
    assert.match(result.clarifications[0].reason, /delivery scope/i);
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

test("assigns unique IDs and verifies full supporting sentences across different briefs", () => {
    const cases = [
        {
            brief: "Customers can browse a product catalog.\nThe store must send order confirmations by email.",
            feature: { text: "Customers can browse products.", source: "Customers can browse a product catalog." },
            nonFunctional: { text: "Order confirmations use email.", source: "The store must send order confirmations by email." }
        },
        {
            brief: "Patients may book appointments online. Staff can reschedule a booking.",
            feature: { text: "Patients book appointments online.", source: "Patients may book appointments online." },
            nonFunctional: { text: "Appointments are encrypted.", source: "Appointment records are encrypted." }
        },
        {
            brief: "The reporting tool exports monthly summaries.\nManagers can filter by department.",
            feature: { text: "Export monthly summaries.", source: "The reporting tool exports monthly summaries." },
            nonFunctional: { text: "Reports load in two seconds.", source: "Reports load in two seconds." }
        }
    ];
    const allIds = new Set();

    for (const sample of cases) {
        const result = normalizeAnalysis({
            title: "Test brief",
            brief: { overview: "A brief overview." },
            extraction: {
                features: [sample.feature],
                nonFunctional: [sample.nonFunctional],
                deliverables: [],
                constraints: []
            },
            classification: { confirmed: [], unclear: [], missing: [] },
            vagueTerms: [],
            conflicts: [],
            traceability: [],
            clarifications: [],
            assumptions: [],
            dependencies: [],
            risks: []
        }, sample.brief);

        assert.equal(result.traceability.length, 2);
        assert.equal(new Set(result.traceability.map((item) => item.requirementId)).size, 2);
        for (const item of result.traceability) {
            assert.match(item.requirementId, /^REQ-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
            assert.ok(!allIds.has(item.requirementId));
            allIds.add(item.requirementId);
            if (item.source) {
                assert.ok(sample.brief.includes(item.source));
                assert.equal(item.evidenceStatus, "verified");
            } else {
                assert.equal(item.evidenceStatus, "unverified");
            }
        }
        assert.equal(
            result.extraction.features[0].requirementId,
            result.traceability.find((item) => item.text === sample.feature.text).requirementId
        );
        assert.equal(
            result.extraction.nonFunctional[0].requirementId,
            result.traceability.find((item) => item.text === sample.nonFunctional.text).requirementId
        );
    }
});

test("does not accept a partial phrase as an exact supporting sentence", () => {
    const result = normalizeAnalysis({
        title: "Project",
        brief: { overview: "Summary." },
        extraction: { features: [{ text: "Browse products", source: "Customers can browse" }], deliverables: [], constraints: [] },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        clarifications: [],
        assumptions: [],
        dependencies: [],
        risks: []
    }, "Customers can browse a product catalog.");

    assert.equal(result.traceability[0].source, "");
    assert.equal(result.traceability[0].evidenceStatus, "unverified");
});

test("reuses one requirement ID when extraction and classification contain the same requirement", () => {
    const source = "Customers can browse a product catalog.";
    const result = normalizeAnalysis({
        title: "Catalog",
        brief: { overview: "A product catalog." },
        extraction: {
            features: [{ text: source, source }],
            deliverables: [],
            constraints: [],
            nonFunctional: []
        },
        classification: {
            confirmed: [{ text: source, source }],
            unclear: [],
            missing: []
        },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        clarifications: [],
        assumptions: [],
        dependencies: [],
        risks: []
    }, source);

    assert.equal(result.traceability.length, 1);
    assert.equal(result.extraction.features[0].requirementId, result.traceability[0].requirementId);
    assert.equal(result.classification.confirmed[0].requirementId, result.traceability[0].requirementId);
});

test("deduplicates equivalent traceability text across categories", () => {
    const source = "Customers can browse a product catalog.";
    const result = normalizeAnalysis({
        title: "Catalog",
        brief: { overview: "A product catalog." },
        extraction: {
            features: [{ text: source, source }],
            deliverables: [],
            constraints: [],
            nonFunctional: []
        },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [
            { text: source, source, category: "Feature" },
            { text: "  customers   can browse a product catalog.  ", source, category: "Requirement" }
        ],
        clarifications: [],
        assumptions: [],
        dependencies: [],
        risks: []
    }, source);

    assert.equal(result.traceability.length, 1);
    assert.match(result.traceability[0].requirementId, /^REQ-[0-9a-f-]{36}$/i);
    assert.equal(result.extraction.features[0].requirementId, result.traceability[0].requirementId);
});

test("keeps critical, high, and medium priorities with concise reasons and deduplicates questions", () => {
    const result = normalizeAnalysis({
        title: "Project",
        brief: { overview: "A project brief." },
        extraction: { features: [], deliverables: [], constraints: [] },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        clarifications: [
            { question: "Which payment provider is required?", priority: "critical", reason: "The payment integration blocks safe checkout design." },
            { question: "What is the launch date?", priority: "high", reason: "The date determines delivery scope and schedule." },
            { question: "Which report format is preferred?", priority: "medium", reason: "The format is useful but can be chosen after core workflows." },
            { question: "  WHICH PAYMENT PROVIDER IS REQUIRED? ", priority: "high", reason: "This duplicate has lower priority." }
        ],
        assumptions: [],
        dependencies: [],
        risks: []
    }, "Customers can pay for orders.");

    assert.deepEqual(result.clarifications.map(({ priority }) => priority), ["critical", "high", "medium"]);
    assert.equal(result.clarifications[0].question, "Which payment provider is required?");
    assert.match(result.clarifications[0].reason, /blocks safe checkout/);
});

test("rejects clarification priorities outside the required scale and missing explanations", () => {
    const base = {
        title: "Project",
        brief: { overview: "A project brief." },
        extraction: { features: [], deliverables: [], constraints: [] },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        assumptions: [],
        dependencies: [],
        risks: []
    };
    const withClarifications = (clarifications) => normalizeAnalysis({
        ...base,
        clarifications
    }, "Customers can pay for orders.");

    assert.throws(() => withClarifications([
        { question: "Which report format is preferred?", priority: "low", reason: "It affects the deliverable." }
    ]), AIResponseError);
    assert.throws(() => withClarifications([
        { question: "Which report format is preferred?", priority: "medium", reason: "" }
    ]), AIResponseError);
    assert.deepEqual(withClarifications([]).clarifications, []);
    assert.throws(() => withClarifications(undefined), AIResponseError);
});

test("rejects malformed or non-object provider responses", () => {
    assert.throws(() => parseJsonObject("{"), AIResponseError);
    assert.throws(() => parseJsonObject("[]"), AIResponseError);
    assert.throws(() => normalizeAnalysis({}, "some input"), AIResponseError);
});
