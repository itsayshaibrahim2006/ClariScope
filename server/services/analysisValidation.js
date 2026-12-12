const { randomUUID } = require("node:crypto");

class AIResponseError extends Error {
    constructor(message) {
        super(message);
        this.name = "AIResponseError";
        this.statusCode = 502;
    }
}

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => typeof value === "string" ? value.trim() : "";
const requirementIdPattern = /^REQ-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const unsupportedEvidenceNote = "AI interpretation; no exact supporting sentence was found in the client text.";
const list = (value, label) => {
    if (value === undefined) {
        return [];
    }
    if (!Array.isArray(value)) {
        throw new AIResponseError(`AI response field "${label}" must be an array.`);
    }
    return value;
};

function sentencesOf(source) {
    return source.split(/(?<=[.!?])\s+|\r?\n+/).map((part) => part.trim()).filter(Boolean);
}

function normalizedWhitespace(value) {
    return value.replace(/\s+/g, " ").trim();
}

function exactSource(candidate, sentences) {
    const value = normalizedWhitespace(text(candidate));
    if (!value) {
        return "";
    }
    return sentences.find((sentence) => normalizedWhitespace(sentence) === value) || "";
}

function normalizeItems(value, label, sentences, category, preserveCategory = false) {
    return list(value, label).map((entry, index) => {
        const item = typeof entry === "string" ? { text: entry } : entry;
        if (isRecord(item) && !text(item.text) &&
            Object.values(item).every((field) => typeof field !== "string" || !field.trim())) {
            return null;
        }
        if (!isRecord(item) || !text(item.text)) {
            throw new AIResponseError(`AI response field "${label}[${index}]" is missing text.`);
        }
        const source = exactSource(item.source, sentences);
        const note = text(item.note);
        return {
            text: text(item.text),
            source,
            note: source
                ? note
                : [note, unsupportedEvidenceNote].filter(Boolean).join(" "),
            category: preserveCategory ? text(item.category) || category : category,
            evidenceStatus: source ? "verified" : "unverified"
        };
    }).filter(Boolean);
}

function requirementKey(item) {
    return normalizedWhitespace(text(item.text)).toLowerCase();
}

function ensureRequirementIds(analysis, requirements) {
    const before = JSON.stringify(analysis);
    const sourceSentences = sentencesOf(typeof requirements === "string" ? requirements : "");
    const candidates = [];
    const addItems = (items, category) => {
        if (!Array.isArray(items)) return;
        for (const item of items) {
            if (isRecord(item) && text(item.text)) {
                candidates.push({
                    ...item,
                    text: text(item.text),
                    category: text(item.category) || category
                });
            }
        }
    };

    addItems(analysis.traceability, "Requirement");
    addItems(analysis.extraction?.features, "Feature");
    addItems(analysis.extraction?.nonFunctional, "Non-functional requirement");
    addItems(analysis.extraction?.deliverables, "Deliverable");
    addItems(analysis.extraction?.constraints, "Constraint");
    addItems(analysis.classification?.confirmed, "Confirmed");
    addItems(analysis.classification?.unclear, "Unclear");

    const rowsByKey = new Map();
    for (const candidate of candidates) {
        const source = exactSource(candidate.source, sourceSentences);
        const normalized = {
            ...candidate,
            source,
            evidenceStatus: source ? "verified" : "unverified"
        };
        if (!source && !normalized.note?.includes(unsupportedEvidenceNote)) {
            normalized.note = [
                text(normalized.note),
                unsupportedEvidenceNote
            ].filter(Boolean).join(" ");
        }

        const key = requirementKey(normalized);
        const existing = rowsByKey.get(key);
        if (!existing) {
            rowsByKey.set(key, normalized);
        } else {
            const merged = {
                ...existing,
                category: existing.category === "Requirement" ? normalized.category : existing.category
            };
            if (!existing.source && source) {
                merged.source = source;
                merged.note = text(existing.note).replace(unsupportedEvidenceNote, "").trim();
                merged.evidenceStatus = "verified";
            }
            rowsByKey.set(key, merged);
        }
    }

    const usedIds = new Set();
    const rows = [...rowsByKey.values()].map((item) => {
        let requirementId = text(item.requirementId);
        if (!requirementIdPattern.test(requirementId) || usedIds.has(requirementId.toLowerCase())) {
            do {
                requirementId = `REQ-${randomUUID()}`;
            } while (usedIds.has(requirementId.toLowerCase()));
        }
        usedIds.add(requirementId.toLowerCase());
        return { ...item, requirementId };
    });
    const idByKey = new Map(rows.map((item) => [requirementKey(item), item.requirementId]));

    const addIds = (items, category) => (Array.isArray(items) ? items.map((item) => {
        if (!isRecord(item) || !text(item.text)) return item;
        const normalized = {
            ...item,
            text: text(item.text),
            category: text(item.category) || category
        };
        const source = exactSource(normalized.source, sourceSentences);
        return {
            ...normalized,
            source,
            evidenceStatus: source ? "verified" : "unverified",
            requirementId: idByKey.get(requirementKey(normalized))
        };
    }) : []);

    analysis.traceability = rows;
    if (isRecord(analysis.extraction)) {
        analysis.extraction.features = addIds(analysis.extraction.features, "Feature");
        analysis.extraction.nonFunctional = addIds(analysis.extraction.nonFunctional, "Non-functional requirement");
        analysis.extraction.deliverables = addIds(analysis.extraction.deliverables, "Deliverable");
        analysis.extraction.constraints = addIds(analysis.extraction.constraints, "Constraint");
    }
    if (isRecord(analysis.classification)) {
        analysis.classification.confirmed = addIds(analysis.classification.confirmed, "Confirmed");
        analysis.classification.unclear = addIds(analysis.classification.unclear, "Unclear");
    }

    return JSON.stringify(analysis) !== before;
}

function normalizeQuestions(value) {
    if (!Array.isArray(value)) {
        throw new AIResponseError('AI response field "clarifications" must be an array.');
    }
    const allowed = new Set(["critical", "high", "medium"]);
    const rank = { critical: 3, high: 2, medium: 1 };
    const questions = new Map();
    value.forEach((question, index) => {
        if (isRecord(question) && !text(question.question) &&
            Object.values(question).every((field) => typeof field !== "string" || !field.trim())) {
            return;
        }
        if (!isRecord(question) || !text(question.question)) {
            throw new AIResponseError(`AI response field "clarifications[${index}]" is missing a question.`);
        }
        const questionText = text(question.question).replace(/\s+/g, " ");
        if (questionText.length > 2000) {
            throw new AIResponseError(`AI response field "clarifications[${index}]" exceeds 2,000 characters.`);
        }
        const priority = text(question.priority).toLowerCase();
        if (!allowed.has(priority)) {
            throw new AIResponseError(`AI response field "clarifications[${index}]" has an unsupported priority.`);
        }
        const reason = text(question.reason);
        if (!reason || reason.length > 500) {
            throw new AIResponseError(`AI response field "clarifications[${index}]" must include a concise priority reason.`);
        }
        const normalized = {
            question: questionText,
            priority,
            reason,
            status: "pending"
        };
        const key = questionText.toLowerCase();
        const existing = questions.get(key);
        if (!existing || rank[priority] > rank[existing.priority]) {
            questions.set(key, normalized);
        }
    });
    return [...questions.values()];
}

function addRuleBasedVagueTerms(detected, sentences) {
    const terms = [
        "user-friendly", "easy to use", "intuitive", "fast", "quickly", "soon",
        "as soon as possible", "secure", "scalable", "robust", "modern",
        "high quality", "reliable", "appropriate", "etc."
    ];
    const result = [...detected];
    for (const sentence of sentences) {
        for (const term of terms) {
            const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const match = sentence.match(new RegExp(`\\b${escaped}\\b`, "i"));
            if (!match || result.some((item) => item.term.toLowerCase() === match[0].toLowerCase())) {
                continue;
            }
            result.push({
                term: match[0],
                sentence,
                reason: "This qualitative term needs measurable acceptance criteria agreed with the client.",
                evidenceStatus: "verified"
            });
        }
    }
    return result;
}

function normalizeAnalysis(value, requirements) {
    if (!isRecord(value)) {
        throw new AIResponseError("The AI provider returned a response that was not a JSON object.");
    }
    if (!isRecord(value.extraction) || !isRecord(value.classification) || !isRecord(value.brief)) {
        throw new AIResponseError("The AI response is missing extraction, classification, or brief data.");
    }

    const sourceSentences = sentencesOf(requirements);
    const extraction = {
        features: normalizeItems(value.extraction.features, "extraction.features", sourceSentences, "Feature"),
        deliverables: normalizeItems(value.extraction.deliverables, "extraction.deliverables", sourceSentences, "Deliverable"),
        constraints: normalizeItems(value.extraction.constraints, "extraction.constraints", sourceSentences, "Constraint"),
        nonFunctional: normalizeItems(value.extraction.nonFunctional, "extraction.nonFunctional", sourceSentences, "Non-functional requirement")
    };
    const classification = {
        confirmed: normalizeItems(value.classification.confirmed, "classification.confirmed", sourceSentences, "Confirmed"),
        unclear: normalizeItems(value.classification.unclear, "classification.unclear", sourceSentences, "Unclear"),
        missing: list(value.classification.missing, "classification.missing").map((entry, index) => {
            const item = typeof entry === "string" ? { text: entry } : entry;
            if (!isRecord(item) || !text(item.text)) {
                throw new AIResponseError(`AI response field "classification.missing[${index}]" is missing text.`);
            }
            return { text: text(item.text), note: text(item.note), source: "" };
        })
    };

    const vagueTerms = list(value.vagueTerms, "vagueTerms").map((entry, index) => {
        if (isRecord(entry) && !text(entry.term) &&
            Object.values(entry).every((field) => typeof field !== "string" || !field.trim())) {
            return null;
        }
        if (!isRecord(entry) || !text(entry.term)) {
            throw new AIResponseError(`AI response field "vagueTerms[${index}]" is missing a term.`);
        }
        const source = exactSource(entry.sentence, sourceSentences);
        return {
            term: text(entry.term),
            sentence: source,
            reason: text(entry.reason),
            evidenceStatus: source ? "verified" : "unverified"
        };
    }).filter(Boolean);
    const validatedVagueTerms = addRuleBasedVagueTerms(vagueTerms, sourceSentences);

    const conflicts = list(value.conflicts, "conflicts").map((entry, index) => {
        if (isRecord(entry) && Object.values(entry).every((field) => typeof field !== "string" || !field.trim())) {
            return null;
        }
        if (!isRecord(entry) || !text(entry.statementA) || !text(entry.statementB)) {
            throw new AIResponseError(`AI response field "conflicts[${index}]" is incomplete.`);
        }
        return {
            statementA: text(entry.statementA),
            statementB: text(entry.statementB),
            explanation: text(entry.explanation),
            clarification: text(entry.clarification)
        };
    }).filter(Boolean);

    const suppliedTraceability = normalizeItems(
        value.traceability,
        "traceability",
        sourceSentences,
        "Requirement",
        true
    );
    const traceability = [
        ...suppliedTraceability,
        ...Object.entries(extraction).flatMap(([key, entries]) =>
            entries.map((entry) => ({
                ...entry,
                category: key === "nonFunctional" ? "Non-functional requirement" : entry.category
            }))
        ),
        ...classification.confirmed,
        ...classification.unclear
    ];
    const traceabilityByKey = new Map();
    for (const entry of traceability) {
        const key = `${entry.category}\u0000${entry.text}`;
        if (!traceabilityByKey.has(key)) {
            traceabilityByKey.set(key, entry);
        }
    }

    const assumptions = normalizeItems(value.assumptions, "assumptions", sourceSentences, "Assumption");
    const dependencies = list(value.dependencies, "dependencies").map((entry, index) => {
        if (isRecord(entry) && Object.values(entry).every((field) => typeof field !== "string" || !field.trim())) {
            return null;
        }
        if (!isRecord(entry) || !text(entry.requirement) || !text(entry.dependsOn)) {
            throw new AIResponseError(`AI response field "dependencies[${index}]" is incomplete.`);
        }
        return {
            requirement: text(entry.requirement),
            dependsOn: text(entry.dependsOn),
            rationale: text(entry.rationale),
            blocked: entry.blocked === true,
            evidenceStatus: exactSource(entry.source, sourceSentences) ? "verified" : "inferred"
        };
    }).filter(Boolean);
    const risks = list(value.risks, "risks").map((entry, index) => {
        if (isRecord(entry) && Object.values(entry).every((field) => typeof field !== "string" || !field.trim())) {
            return null;
        }
        if (!isRecord(entry) || !text(entry.title) || !text(entry.cause) || !text(entry.impact)) {
            throw new AIResponseError(`AI response field "risks[${index}]" is incomplete.`);
        }
        const severity = text(entry.severity).toLowerCase();
        return {
            title: text(entry.title),
            severity: ["high", "medium", "low"].includes(severity) ? severity : "medium",
            cause: text(entry.cause),
            impact: text(entry.impact),
            mitigation: text(entry.mitigation),
            evidenceStatus: exactSource(entry.source, sourceSentences) ? "verified" : "inferred"
        };
    }).filter(Boolean);

    if (!text(value.brief.overview)) {
        throw new AIResponseError("The AI response is missing a project overview.");
    }

    const analysis = {
        title: text(value.title) || "Untitled Project",
        brief: {
            overview: text(value.brief.overview),
            objectives: normalizeItems(value.brief.objectives, "brief.objectives", sourceSentences, "Objective"),
            confirmedRequirements: Array.isArray(value.brief.confirmedRequirements) ? value.brief.confirmedRequirements : [],
            unresolvedRequirements: Array.isArray(value.brief.unresolvedRequirements) ? value.brief.unresolvedRequirements : []
        },
        extraction,
        classification,
        vagueTerms: validatedVagueTerms,
        conflicts,
        traceability: [...traceabilityByKey.values()],
        clarifications: normalizeQuestions(value.clarifications),
        assumptions,
        dependencies,
        risks
    };
    ensureRequirementIds(analysis, requirements);
    return analysis;
}

function parseJsonObject(content) {
    if (typeof content !== "string" || !content.trim()) {
        throw new AIResponseError("The AI provider returned an empty response.");
    }
    try {
        const result = JSON.parse(content);
        if (!isRecord(result)) {
            throw new AIResponseError("The AI provider returned JSON that was not an object.");
        }
        return result;
    } catch (error) {
        if (error instanceof AIResponseError) {
            throw error;
        }
        throw new AIResponseError(`The AI provider returned malformed JSON: ${error.message}`);
    }
}

module.exports = {
    AIResponseError,
    normalizeAnalysis,
    parseJsonObject,
    exactSource,
    sentencesOf,
    ensureRequirementIds
};
