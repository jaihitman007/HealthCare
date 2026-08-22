import { PreVisitSummary, PostVisitSummary } from '../types';

export class MockAnthropicService {
  static async analyzeSymptoms(symptoms: string): Promise<PreVisitSummary> {
    // Artificial small latency to simulate LLM network call
    await new Promise((r) => setTimeout(r, 400));

    const sympLower = symptoms.toLowerCase();
    let urgency: 'Low' | 'Medium' | 'High' = 'Medium';
    if (
      sympLower.includes('chest pain') ||
      sympLower.includes('shortness of breath') ||
      sympLower.includes('severe bleeding') ||
      sympLower.includes('unconscious') ||
      sympLower.includes('stroke')
    ) {
      urgency = 'High';
    } else if (
      sympLower.includes('mild') ||
      sympLower.includes('routine') ||
      sympLower.includes('checkup') ||
      sympLower.includes('minor itch')
    ) {
      urgency = 'Low';
    }

    return {
      urgency_level: urgency,
      chief_complaint: symptoms.length > 80 ? symptoms.slice(0, 80) + '...' : symptoms,
      suggested_questions: [
        'How long have you been experiencing these specific symptoms?',
        'Have you noticed any triggers or factors that worsen or alleviate the condition?',
        'Are you currently taking any prescription medications or over-the-counter supplements?',
      ],
    };
  }

  static async generatePostVisitSummary(notes: string): Promise<PostVisitSummary> {
    await new Promise((r) => setTimeout(r, 400));

    return {
      summary: `Based on your consultation, the doctor evaluated your condition and provided personalized clinical guidance. Clinical focus: ${notes.slice(0, 100)}...`,
      medication_schedule: 'Take prescribed medication according to dosage instructions. Maintain proper hydration and get adequate rest.',
      follow_up_steps: [
        'Schedule a follow-up appointment in 1-2 weeks if symptoms persist.',
        'Monitor your symptoms daily and record any notable changes.',
        'Seek immediate emergency care if symptoms significantly worsen or if you experience difficulty breathing.',
      ],
    };
  }
}

export class MockEmailProvider {
  static async sendMail(options: { to: string; subject: string; text?: string; html?: string }): Promise<{ messageId: string }> {
    const fakeId = `mock-email-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`\n📧 [MockEmail] Sent to: ${options.to} | Subject: "${options.subject}" | ID: ${fakeId}`);
    return { messageId: fakeId };
  }
}

export class MockCalendarProvider {
  static async createEvent(summary: string, startIso: string, endIso: string, attendeeEmail: string) {
    const eventId = `gcal-evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`📅 [MockCalendar] Event created: "${summary}" (${startIso} - ${endIso}) for ${attendeeEmail} -> ID: ${eventId}`);
    return { id: eventId, htmlLink: `https://calendar.google.com/event?eid=${eventId}` };
  }

  static async updateEvent(eventId: string, summary: string, startIso: string, endIso: string) {
    console.log(`📅 [MockCalendar] Event updated: ${eventId} -> "${summary}" (${startIso} - ${endIso})`);
    return { id: eventId, updated: true };
  }

  static async deleteEvent(eventId: string) {
    console.log(`📅 [MockCalendar] Event deleted: ${eventId}`);
    return { deleted: true };
  }
}
