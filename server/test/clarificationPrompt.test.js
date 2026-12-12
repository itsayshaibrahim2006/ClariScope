const test = require("node:test");
const assert = require("node:assert/strict");

const groqClient = require("../services/groqClient");
const originalGetGroqClient = groqClient.getGroqClient;
let capturedRequest;
const response = {
    title: "Appointment booking",
    brief: { overview: "Customers book appointments online." },
    extraction: { features: [], nonFunctional: [], deliverables: [], constraints: [] },
    classification: { confirmed: [], unclear: [], missing: [] },
    vagueTerms: [],
    conflicts: [],
    traceability: [],
    clarifications: [
        {
            question: "Which identity provider must customers use?",
            priority: "critical",
            reason: "Authentication choices determine the access flow and security design."
        },
        {
            question: "Which appointment reminders are required?",
            priority: "high",
            reason: "Reminder channels affect delivery scope and operating cost."
        },
        {
            question: "Should calendar colors be customizable?",
            priority: "medium",
            reason: "This affects presentation but not core booking functionality."
        }
    ],
    assumptions: [],
    dependencies: [],
    risks: []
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
const servicePath = require.resolve("../services/aiService");
delete require.cache[servicePath];
const { analyzeRequirements } = require("../services/aiService");
groqClient.getGroqClient = originalGetGroqClient;

test("sends the client brief and impact rubric to Groq and preserves its priorities", async () => {
    const brief = "Customers can book appointments online. The service should be easy to use.";
    const result = await analyzeRequirements(brief);
    const systemPrompt = capturedRequest.messages.find((message) => message.role === "system").content.toLowerCase();
    const userPrompt = capturedRequest.messages.find((message) => message.role === "user").content;

    assert.equal(userPrompt, brief);
    assert.match(systemPrompt, /missing information, vague terms and contradictory instructions/);
    assert.match(systemPrompt, /critical: the answer blocks a core capability/);
    assert.match(systemPrompt, /high: the answer could materially change functionality, scope, cost or schedule/);
    assert.match(systemPrompt, /medium: the answer is useful but has limited impact/);
    assert.deepEqual(result.clarifications.map(({ priority }) => priority), ["critical", "high", "medium"]);
});
