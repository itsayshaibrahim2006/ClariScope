const test = require("node:test");
const assert = require("node:assert/strict");

const groqClient = require("../services/groqClient");
const originalGetGroqClient = groqClient.getGroqClient;
let responses;
let requests;

groqClient.getGroqClient = () => ({
    chat: {
        completions: {
            create: async (request) => {
                requests.push(request);
                return { choices: [{ message: { content: responses.shift() } }] };
            }
        }
    }
});
const servicePath = require.resolve("../services/aiService");
delete require.cache[servicePath];
const { analyzeRequirements } = require("../services/aiService");
groqClient.getGroqClient = originalGetGroqClient;

function analysis(clarifications) {
    return JSON.stringify({
        title: "Appointment booking",
        brief: { overview: "Customers book appointments online." },
        extraction: { features: [], nonFunctional: [], deliverables: [], constraints: [] },
        classification: { confirmed: [], unclear: [], missing: [] },
        vagueTerms: [],
        conflicts: [],
        traceability: [],
        clarifications,
        assumptions: [],
        dependencies: [],
        risks: []
    });
}

test("retries once when Groq returns clarifications in the wrong shape", async () => {
    const brief = "Customers can book appointments online.";
    const clarifications = [{
        question: "Which identity provider must customers use?",
        priority: "high",
        reason: "The sign-in choice affects the authentication flow."
    }];
    responses = [
        analysis({ question: clarifications[0].question }),
        analysis(clarifications)
    ];
    requests = [];

    const result = await analyzeRequirements(brief);

    assert.equal(requests.length, 2);
    assert.equal(requests[1].messages.at(-1).role, "user");
    assert.match(requests[1].messages.at(-1).content, /clarifications as an array/);
    assert.deepEqual(result.clarifications.map(({ question }) => question), [
        clarifications[0].question
    ]);
});

test("surfaces the validation error when the repaired response is still invalid", async () => {
    responses = [analysis(null), analysis({})];
    requests = [];

    await assert.rejects(
        analyzeRequirements("Customers can book appointments online."),
        /AI response field "clarifications" must be an array/
    );
    assert.equal(requests.length, 2);
});
