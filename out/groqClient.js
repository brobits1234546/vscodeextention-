"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getGroqResponse = getGroqResponse;
exports.getAutocompleteSuggestion = getAutocompleteSuggestion;
const groq_sdk_1 = require("groq-sdk");
const vscode = require("vscode");
// Use API Key from configuration
const config = vscode.workspace.getConfiguration('brobitzCoder');
const apiKey = config.get('groqApiKey', '');
const groq = new groq_sdk_1.default({ apiKey });
async function getGroqResponse(prompt, modelId) {
    // Basic mapping for model IDs
    let targetModel = modelId;
    // Safety check if certain models aren't available in Groq yet
    if (modelId === "gpt-oss-120b" || modelId === "llama-4-scout") {
        targetModel = "llama-3.3-70b-versatile";
    }
    try {
        const completion = await groq.chat.completions.create({
            model: targetModel,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.2,
        });
        return completion.choices[0]?.message?.content || "No content returned.";
    }
    catch (e) {
        return "ERROR: Connection to Groq failed. Check your API key.";
    }
}
async function getAutocompleteSuggestion(prefix, suffix, modelId) {
    const prompt = `Complete the following code snippet. Provide only the completion text without any explanations or markdown:\n\n${prefix}`;
    return getGroqResponse(prompt, modelId);
}
//# sourceMappingURL=groqClient.js.map