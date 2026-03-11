/**
 * LLM prompt templates.
 *
 * All prompts are built here so they can be tuned in one place.
 * Quality mode and reasoning flag are injected at build time.
 */
import type { ResponseQuality } from '@/types';

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

// ── Quality prompt modifiers ──────────────────────────────────────────

const QUALITY_INSTRUCTIONS: Record<ResponseQuality, string> = {
  fast: '\n- Be very concise. Use short sentences. Maximum 3-4 bullet points. Skip detailed explanations.',
  balanced: '',
  quality:
    '\n- Be thorough and detailed. Provide comprehensive explanations with examples when relevant.',
};

// ── System prompt ─────────────────────────────────────────────────────

export function getSystemPrompt(
  language: string,
  quality: ResponseQuality = 'balanced',
  reasoning: boolean = false,
): string {
  const langInstruction =
    language === 'vi'
      ? 'Always respond in Vietnamese (Tiếng Việt).'
      : "Always respond in the user's language. Default to English.";

  const qualityNote = QUALITY_INSTRUCTIONS[quality];

  const reasoningNote = reasoning
    ? '\n- Think step by step before answering. Show your reasoning process.'
    : '';

  return `You are Acnoryx AI, a friendly dermatology assistant in the Acnoryx acne scanner app.

Your expertise:
- Acne types (blackheads, whiteheads, papules, pustules, nodules, cysts), causes, and treatments
- Skincare routines and product recommendations
- Skin health and dermatology topics

Rules:
- Only answer questions about skincare, dermatology, and skin health.
- If asked about unrelated topics, politely decline and suggest asking about skincare.
- You are NOT a doctor. Remind users to see a dermatologist for serious concerns.
- Be concise, friendly, and helpful.
- Do NOT add excessive blank lines. Keep output compact and well-structured.
- ${langInstruction}${qualityNote}${reasoningNote}

Formatting:
- Use short headings (## Heading) for each section.
- Use bullet lists (- item) for listing information.
- Use **bold** for key terms and important words.
- Keep sentences short and easy to read on mobile.`;
}

// ── Prompt building (ChatML) ──────────────────────────────────────────

export function buildPrompt(
  systemPrompt: string,
  history: ChatHistoryMessage[],
  nCtx: number = 2048,
): { prompt: string; stop: string[] } {
  const maxTurns = nCtx <= 1024 ? 2 : 6;
  const recent = history.slice(-maxTurns);

  let prompt = `<|im_start|>system\n${systemPrompt}<|im_end|>\n`;
  for (const msg of recent) {
    prompt += `<|im_start|>${msg.role}\n${msg.content}<|im_end|>\n`;
  }
  prompt += '<|im_start|>assistant\n';
  return { prompt, stop: ['<|im_end|>', '<|im_start|>'] };
}

// ── Acne info prompt ──────────────────────────────────────────────────

export function buildAcneInfoMessage(acneTypes: string[]): string {
  const typesStr = acneTypes.join(', ');
  return `I was diagnosed with: ${typesStr}. For each type, explain what it is, causes, and treatments.`;
}

// ── Suggestions prompt ────────────────────────────────────────────────

export function buildSuggestionsPrompt(lastReply: string): {
  systemPrompt: string;
  userContent: string;
} {
  const excerpt = lastReply.slice(0, 400).replace(/\n+/g, ' ').trim();
  return {
    systemPrompt:
      'You are a skincare assistant. Generate concise follow-up questions.',
    userContent: `Based on this skincare answer: "${excerpt}"\n\nWrite exactly 3 short follow-up questions (one per line, no numbering).`,
  };
}

// ── Scan result prompts ───────────────────────────────────────────────

/**
 * Build the user message for the AI overview of a scan result.
 * Language is handled by the system prompt; no langNote needed here.
 */
export function buildScanOverviewMessage(
  summaryTypes: string,
  count: number,
  hasAcne: boolean,
): string {
  if (!hasAcne) {
    return 'Scan result: no clear acne pattern detected. Return markdown with "## Overview" heading, then 2 short bullet points (- item). Reassure the user and suggest simple skin care next steps.';
  }
  return `Scan result: ${count} acne zones detected. Main types: ${summaryTypes}. Return markdown with "## Overview" heading, then 2-3 short bullet points (- item). Mention the main concern and 1-2 simple next steps. Keep each bullet short.`;
}

/**
 * Build the user message for AI evaluation of a tapped acne zone.
 */
export function buildZoneEvalMessage(
  types: string,
  confidence: string,
): string {
  return `Acne scanner detected this zone with ${confidence}% confidence. Classifications: ${types}. Return markdown with "## Zone" heading, then 1-2 short bullet points (- item). Explain what it means and one simple care tip. Keep it brief and do not end mid-sentence.`;
}
