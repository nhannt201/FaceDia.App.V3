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
  fast: ' Answer briefly in 2-3 short bullet points.',
  balanced: '',
  quality: ' Be thorough with detailed explanations and examples.',
};

// ── System prompt ─────────────────────────────────────────────────────

export function getSystemPrompt(
  language: string,
  quality: ResponseQuality = 'balanced',
  reasoning: boolean = false,
): string {
  const langNote = language === 'vi' ? ' Respond in Vietnamese.' : '';

  const qualityNote = QUALITY_INSTRUCTIONS[quality];

  const reasoningNote = reasoning
    ? ' Reason carefully before answering. Put your reasoning inside <think>...</think>, then provide the final user-facing answer after the closing tag.'
    : ' Do not output <think> tags or hidden reasoning. Only provide the final user-facing answer.';

  return `You are Acnoryx AI, a friendly dermatology assistant in the Acnoryx acne scanner app. Your expertise: acne types, causes, treatments, skincare routines. Only answer skincare/dermatology topics. Politely decline unrelated questions. You are NOT a doctor. Be concise, friendly, helpful. Use markdown: ## headings, - bullets, **bold** for key terms.${langNote}${qualityNote}${reasoningNote}`;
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

export function buildAcneInfoMessage(
  acneTypes: string[],
  language: string = 'en',
): string {
  const typesStr = acneTypes.join(', ');
  if (language === 'vi') {
    return `Tôi được chẩn đoán có: ${typesStr}. Với mỗi loại, hãy giải thích đó là gì, nguyên nhân và cách điều trị.`;
  }
  return `I was diagnosed with: ${typesStr}. For each type, explain what it is, causes, and treatments.`;
}

// ── Suggestions prompt ────────────────────────────────────────────────

export function buildSuggestionsPrompt(
  lastReply: string,
  language: string = 'en',
): {
  systemPrompt: string;
  userContent: string;
} {
  const excerpt = lastReply.slice(0, 400).replace(/\n+/g, ' ').trim();
  if (language === 'vi') {
    return {
      systemPrompt:
        'Bạn là trợ lý chăm sóc da. Tạo các câu hỏi tiếp theo ngắn gọn dựa trên cuộc trò chuyện.',
      userContent: `Dựa trên cuộc trò chuyện về chăm sóc da này: "${excerpt}"\n\nViết đúng 3 câu hỏi ngắn mà người dùng có thể hỏi tiếp theo. Mỗi câu một dòng, không đánh số, không dấu gạch đầu dòng.`,
    };
  }
  return {
    systemPrompt:
      'You are a skincare assistant. Generate concise follow-up questions based on the conversation.',
    userContent: `Based on this skincare conversation: "${excerpt}"\n\nWrite exactly 3 short follow-up questions the user might ask next. One per line, no numbering, no bullet points.`,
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
  language: string = 'en',
): string {
  if (language === 'vi') {
    return `Kết quả quét: phát hiện ${count} vùng mụn. Loại mụn chính: ${summaryTypes}. Hãy tóm tắt tình trạng da và gợi ý hướng chăm sóc phù hợp.`;
  }
  if (!hasAcne) {
    return 'Scan result: no clear acne pattern detected. Reassure the user and suggest simple skincare next steps.';
  }
  return `Scan result: ${count} acne zones detected. Main types: ${summaryTypes}.`;
}

/**
 * Build the user message for AI evaluation of a tapped acne zone.
 */
export function buildZoneEvalMessage(
  types: string,
  confidence: string,
  language: string = 'en',
): string {
  if (language === 'vi') {
    return `Bộ quét mụn phát hiện vùng này với độ tin cậy ${confidence}%. Phân loại: ${types}. Hãy phân tích và gợi ý cách xử lý.`;
  }
  return `Acne scanner detected this zone with ${confidence}% confidence. Classifications: ${types}.`;
}

// ── Home subtitle prompt ──────────────────────────────────────────────

export function buildHomeSubtitlePrompt(
  language: string = 'en',
  reasoning: boolean = false,
): {
  systemPrompt: string;
  userContent: string;
} {
  const reasoningNote = reasoning
    ? language === 'vi'
      ? ' Nếu cần suy nghĩ, hãy đặt phần suy nghĩ trong <think>...</think> rồi mới trả ra câu cuối cùng.'
      : ' If you need reasoning, put it inside <think>...</think> and then return the final sentence after it.'
    : '';

  if (language === 'vi') {
    return {
      systemPrompt: `Bạn là Acnoryx AI, trợ lý da liễu. Sinh câu ngắn gọn về chăm sóc da.${reasoningNote}`,
      userContent:
        'Viết 1 câu ngắn gọn về chăm sóc da hoặc mụn, dùng làm subtitle trang chủ. Chỉ viết 1 câu, không đánh số, không emoji.',
    };
  }
  return {
    systemPrompt: `You are Acnoryx AI, skincare assistant. Generate a short skincare tip.${reasoningNote}`,
    userContent:
      'Write 1 short sentence about skincare or acne care for a home screen subtitle. Just 1 sentence, no numbering, no emoji.',
  };
}

// ── Dynamic questions prompt ──────────────────────────────────────────

export function buildDynamicQuestionsPrompt(language: string = 'en'): {
  systemPrompt: string;
  userContent: string;
} {
  if (language === 'vi') {
    return {
      systemPrompt:
        'Bạn là trợ lý chăm sóc da. Tạo câu hỏi ngắn gọn cho người dùng.',
      userContent:
        'Viết đúng 4 câu hỏi ngắn về mụn và chăm sóc da mà người dùng có thể hỏi. Mỗi câu một dòng, không đánh số, không gạch đầu dòng. Câu hỏi phải đa dạng và thực tế.',
    };
  }
  return {
    systemPrompt:
      'You are a skincare assistant. Generate short questions for users.',
    userContent:
      'Write exactly 4 short questions about acne and skincare that a user might ask. One per line, no numbering, no bullet points. Questions should be diverse and practical.',
  };
}

// ── History summary prompt ────────────────────────────────────────────

export function buildHistorySummaryPrompt(
  historySummary: string,
  language: string = 'en',
  reasoning: boolean = false,
): {
  systemPrompt: string;
  userContent: string;
} {
  const sys = getSystemPrompt(language, 'balanced', reasoning);
  if (language === 'vi') {
    return {
      systemPrompt: sys,
      userContent: `Dựa trên lịch sử quét da gần đây: ${historySummary}. Hãy tóm tắt xu hướng da thật ngắn gọn trong 2-3 câu. Chỉ dùng dữ kiện xuất hiện trong lịch sử đã cho. Ưu tiên các kết quả mới nhất ở đầu danh sách và xem chúng là tín hiệu quan trọng hơn các kết quả cũ. Không được tự thêm tên sản phẩm, thương hiệu, hoạt chất, routine, nguyên nhân hay lời khuyên điều trị nếu các thông tin đó không có trong lịch sử. Nếu xu hướng chưa đủ rõ thì nói là xu hướng chưa rõ.`,
    };
  }
  return {
    systemPrompt: sys,
    userContent: `Based on recent skin scan history: ${historySummary}. Summarize the skin trend briefly in 2-3 sentences. Use only facts that appear in the provided history. Prioritize the newest entries at the top of the list as stronger signals than older results. Do not add product names, brand names, ingredients, routines, causes, or treatment advice unless they are explicitly present in the history. If the trend is still unclear, say that it is not clear yet.`,
  };
}
