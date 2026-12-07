require("../config/env");
const Groq = require("groq-sdk");

function getGroqClient() {
    const apiKey = (process.env.GROQ_API_KEY || "").trim();

    if (!apiKey || apiKey.toLowerCase() === "your_groq_api_key") {
        const error = new Error(
            "GROQ_API_KEY is missing. Set it in server/.env to use AI features."
        );
        error.statusCode = 503;
        throw error;
    }

    return new Groq({ apiKey });
}

function normalizeGroqError(error) {
    const providerStatus = Number(error?.status || error?.statusCode);
    let statusCode = 502;
    let message = "The AI provider could not complete the request. Please try again.";

    if (providerStatus === 401 || providerStatus === 403) {
        statusCode = 503;
        message = "Groq rejected the API key. Check GROQ_API_KEY in server/.env and restart the backend.";
    } else if (providerStatus === 429) {
        statusCode = 429;
        message = "Groq rate limit reached. Wait briefly before trying again.";
    } else if (providerStatus === 408 || providerStatus === 504 ||
        /timeout/i.test(error?.name || "")) {
        statusCode = 504;
        message = "The AI request timed out. Please try again.";
    } else if (providerStatus >= 500 || error?.name === "APIConnectionError") {
        statusCode = 503;
        message = "Groq is temporarily unavailable. Please try again later.";
    }

    const normalized = new Error(message);
    normalized.statusCode = statusCode;
    return normalized;
}

async function withGroqErrors(operation) {
    try {
        return await operation();
    } catch (error) {
        throw normalizeGroqError(error);
    }
}

module.exports = { getGroqClient, normalizeGroqError, withGroqErrors };
