import Groq from 'groq-sdk';
import { config } from '../config/env';
import { PreVisitSummary, PostVisitSummary } from '../types';
import { MockAnthropicService } from '../utils/mockProviders';

export class LlmService {
  private static groqClient: Groq | null = null;
  private static cachedModel: string | null = null;

  private static getClient(): Groq | null {
    if (config.useMockLlm || !config.groqApiKey) {
      return null;
    }
    if (!this.groqClient) {
      this.groqClient = new Groq({
        apiKey: config.groqApiKey,
      });
    }
    return this.groqClient;
  }

  /**
   * Dynamically gets available Groq model or falls back to configured model
   */
  private static async getAvailableModel(client: Groq): Promise<string> {
    if (this.cachedModel) return this.cachedModel;
    if (config.groqModel && config.groqModel !== 'auto') {
      this.cachedModel = config.groqModel;
      return this.cachedModel;
    }

    try {
      const modelsList = await client.models.list();
      const availableIds = modelsList.data.map((m) => m.id);
      
      const preferredModels = [
        'llama-3.3-70b-versatile',
        'llama-3.1-70b-versatile',
        'llama-3.1-8b-instant',
        'llama3-70b-8192',
        'mixtral-8x7b-32768',
        'gemma2-9b-it',
      ];

      for (const pref of preferredModels) {
        if (availableIds.includes(pref)) {
          this.cachedModel = pref;
          return pref;
        }
      }

      if (availableIds.length > 0) {
        this.cachedModel = availableIds[0];
        return this.cachedModel;
      }
    } catch {
      // Fallback
    }

    this.cachedModel = config.groqModel || 'llama-3.3-70b-versatile';
    return this.cachedModel;
  }

  /**
   * Helper to clean and parse JSON from Groq completions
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
   * Phase 4: Pre-Visit Symptom Analysis via Groq LLM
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
    const systemPrompt = `You are an expert medical AI assistant. You must respond with STRICT JSON ONLY.
The JSON object must follow this exact schema:
{
  "urgency_level": "Low" | "Medium" | "High",
  "chief_complaint": "string",
  "suggested_questions": ["question 1", "question 2", "question 3"]
}`;

    const modelToUse = await this.getAvailableModel(client);

    // Attempt with 1 retry + backoff
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const completion = await client.chat.completions.create({
          model: modelToUse,
          response_format: { type: 'json_object' },
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
            {
              role: 'user',
              content: exactPrompt,
            },
          ],
        });

        const content = completion.choices[0]?.message?.content;
        if (content) {
          const parsed = this.extractJson<PreVisitSummary>(content);
          if (parsed && parsed.urgency_level && parsed.chief_complaint && Array.isArray(parsed.suggested_questions)) {
            return { summary: parsed, aiStatus: 'COMPLETED' };
          }
        }
      } catch (err: any) {
        console.warn(`[LlmService:Groq] Attempt ${attempt} failed analyzing symptoms:`, err.message);
        if (attempt === 1) {
          // Exponential backoff before retry (1000ms)
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }

    // Graceful degradation: do NOT block booking, return null summary with UNAVAILABLE status
    console.error('[LlmService:Groq] LLM analysis unavailable after retries; degrading gracefully.');
    return { summary: null, aiStatus: 'UNAVAILABLE' };
  }

  /**
   * Phase 5: Post-Visit Summary & Schedule Generation via Groq LLM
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
    const systemPrompt = `You are a medical communicator assistant. You must respond with STRICT JSON ONLY.
The JSON object must follow this exact schema:
{
  "summary": "patient-friendly summary explanation of the diagnosis and consultation",
  "medication_schedule": "clear schedule and instructions for taking prescribed medications",
  "follow_up_steps": ["step 1", "step 2", "step 3"]
}`;

    const modelToUse = await this.getAvailableModel(client);

    // Attempt with 1 retry + backoff
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const completion = await client.chat.completions.create({
          model: modelToUse,
          response_format: { type: 'json_object' },
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
            {
              role: 'user',
              content: exactPrompt,
            },
          ],
        });

        const content = completion.choices[0]?.message?.content;
        if (content) {
          const parsed = this.extractJson<PostVisitSummary>(content);
          if (parsed && parsed.summary && parsed.medication_schedule && Array.isArray(parsed.follow_up_steps)) {
            return { summary: parsed, aiStatus: 'COMPLETED' };
          }
        }
      } catch (err: any) {
        console.warn(`[LlmService:Groq] Attempt ${attempt} failed generating post-visit summary:`, err.message);
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }

    // Graceful degradation
    console.error('[LlmService:Groq] Post-visit LLM summary unavailable after retries; degrading gracefully.');
    return { summary: null, aiStatus: 'UNAVAILABLE' };
  }
}
