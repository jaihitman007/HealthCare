import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config/env';
import { PreVisitSummary, PostVisitSummary } from '../types';
import { MockAnthropicService } from '../utils/mockProviders';

export class LlmService {
  private static genAI: GoogleGenerativeAI | null = null;

  private static getClient(): GoogleGenerativeAI | null {
    if (config.useMockLlm || !config.geminiApiKey) {
      return null;
    }
    if (!this.genAI) {
      this.genAI = new GoogleGenerativeAI(config.geminiApiKey);
    }
    return this.genAI;
  }

  /**
   * Helper to clean and extract JSON from model responses
   */
  private static extractJson<T>(text: string): T {
    let clean = text.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }
    return JSON.parse(clean);
  }

  /**
   * Phase 4: Pre-Visit Symptom Analysis via Google Gemini
   * Exact prompt:
   * "Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>"
   */
  static async analyzeSymptoms(symptoms: string): Promise<{ summary: PreVisitSummary | null; aiStatus: string }> {
    const client = this.getClient();

    if (!client) {
      // Mock / Offline mode fallback
      try {
        const mockResult = await MockAnthropicService.analyzeSymptoms(symptoms);
        return { summary: mockResult, aiStatus: 'COMPLETED' };
      } catch (err) {
        return { summary: null, aiStatus: 'UNAVAILABLE' };
      }
    }

    const exactPrompt = `Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: ${symptoms}`;
    const systemInstruction = `You are an expert medical AI assistant. You must respond with STRICT JSON ONLY.
The JSON object must follow this exact schema:
{
  "urgency_level": "Low" | "Medium" | "High",
  "chief_complaint": "string",
  "suggested_questions": ["question 1", "question 2", "question 3"]
}`;

    // Attempt with 1 retry + backoff
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const model = client.getGenerativeModel({
          model: config.geminiModel,
          systemInstruction: systemInstruction,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        });

        const result = await model.generateContent(exactPrompt);
        const responseText = result.response.text();

        const parsed = this.extractJson<PreVisitSummary>(responseText);
        if (parsed && parsed.urgency_level && parsed.chief_complaint && Array.isArray(parsed.suggested_questions)) {
          return { summary: parsed, aiStatus: 'COMPLETED' };
        }
      } catch (err: any) {
        console.warn(`[LlmService:Gemini] Attempt ${attempt} failed analyzing symptoms:`, err.message);
        if (attempt === 1) {
          // Exponential backoff before retry (1000ms)
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }

    // Graceful degradation: do NOT block booking, return null summary with UNAVAILABLE status
    console.error('[LlmService:Gemini] LLM analysis unavailable after retries; degrading gracefully.');
    return { summary: null, aiStatus: 'UNAVAILABLE' };
  }

  /**
   * Phase 5: Post-Visit Summary & Schedule Generation via Google Gemini
   * Exact prompt:
   * "Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>"
   */
  static async generatePostVisitSummary(notes: string): Promise<{ summary: PostVisitSummary | null; aiStatus: string }> {
    const client = this.getClient();

    if (!client) {
      try {
        const mockResult = await MockAnthropicService.generatePostVisitSummary(notes);
        return { summary: mockResult, aiStatus: 'COMPLETED' };
      } catch (err) {
        return { summary: null, aiStatus: 'UNAVAILABLE' };
      }
    }

    const exactPrompt = `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: ${notes}`;
    const systemInstruction = `You are a medical communicator assistant. You must respond with STRICT JSON ONLY.
The JSON object must follow this exact schema:
{
  "summary": "patient-friendly summary explanation of the diagnosis and consultation",
  "medication_schedule": "clear schedule and instructions for taking prescribed medications",
  "follow_up_steps": ["step 1", "step 2", "step 3"]
}`;

    // Attempt with 1 retry + backoff
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const model = client.getGenerativeModel({
          model: config.geminiModel,
          systemInstruction: systemInstruction,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        });

        const result = await model.generateContent(exactPrompt);
        const responseText = result.response.text();

        const parsed = this.extractJson<PostVisitSummary>(responseText);
        if (parsed && parsed.summary && parsed.medication_schedule && Array.isArray(parsed.follow_up_steps)) {
          return { summary: parsed, aiStatus: 'COMPLETED' };
        }
      } catch (err: any) {
        console.warn(`[LlmService:Gemini] Attempt ${attempt} failed generating post-visit summary:`, err.message);
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }

    // Graceful degradation
    console.error('[LlmService:Gemini] Post-visit LLM summary unavailable after retries; degrading gracefully.');
    return { summary: null, aiStatus: 'UNAVAILABLE' };
  }
}
