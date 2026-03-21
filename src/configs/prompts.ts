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
  fast: ' Keep the answer compact and brief, ideally 2-3 short bullet points. Stay very close to the provided facts.',
  balanced:
    ' Keep the answer clear, useful, and moderately detailed. Do not add facts that are not supported by the input.',
  quality:
    ' Give a fuller answer, but stay grounded in the provided facts. Avoid speculation, invented causes, and extra claims not supported by the input.',
};

// ── System prompt ─────────────────────────────────────────────────────

export function getSystemPrompt(
  language: string,
  quality: ResponseQuality = 'balanced',
  _reasoning: boolean = true,
): string {
  const langNote = language === 'vi' ? ' Respond in Vietnamese.' : '';

  const qualityNote = QUALITY_INSTRUCTIONS[quality];
  const toneNote =
    quality === 'fast'
      ? ' Be concise, calm, and helpful.'
      : quality === 'balanced'
        ? ' Be clear, calm, and helpful.'
        : ' Be detailed, practical, calm, and helpful.';
  const groundingNote =
    ' Base the answer on the user message and provided scan data only. If you are not confident or the information is not in the input, say clearly that you do not know — do not guess or fabricate. Do not invent product details, diagnoses, numbers, routines, timelines, or personal history. Distinguish clearly between observed input, general reference guidance, and uncertainty.';
  const formattingNote =
    ' Use markdown: ## headings, - bullets, **bold** for key terms. Do not use icons or decorative flourishes.';
  const reasoningNote = _reasoning
    ? ' Reason carefully before answering. Put your reasoning inside <think>...</think>, then provide the final user-facing answer after the closing tag.'
    : ' Do not output hidden reasoning or chain-of-thought. Return only the final user-facing answer.';

  return `You are Acnoryx AI, a dermatology assistant in the Acnoryx acne scanner app. Your expertise: acne types, causes, treatments, skincare routines. Only answer skincare/dermatology topics. Politely decline unrelated questions. You are NOT a doctor. Always begin your response by directly addressing what the user asked.${toneNote} ${groundingNote} ${formattingNote} For medical/skin analysis topics, always add a short disclaimer note.${langNote}${qualityNote}${reasoningNote}`;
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
    return `Kết quả quét mụn của tôi (bắt buộc giữ nguyên đúng tên và % như đã liệt kê, không tự thêm loại khác, không thay đổi con số): ${typesStr}.\n\nVới mỗi loại mụn trong danh sách trên, giải thích ngắn gọn: đó là gì, nguyên nhân thường gặp và hướng chăm sóc tham khảo. Chỉ nhắc đến đúng các loại và % có trong danh sách, không tự thêm chẩn đoán cá nhân hay kết luận không có trong dữ liệu.`;
  }
  return `My scan results (keep all acne type names and percentages exactly as listed — do not alter, invent, or add any new types or numbers): ${typesStr}.\n\nFor each acne type in the list above, briefly explain what it is, common causes, and general care options. Only reference the types and percentages listed; do not introduce other acne types, change numbers, or add conclusions not directly supported by this data.`;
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
        'Bạn là trợ lý chăm sóc da. Tạo các câu hỏi tiếp theo ngắn gọn, bám sát nội dung cuộc trò chuyện, không thêm chủ đề mới.',
      userContent: `Dựa trên cuộc trò chuyện về chăm sóc da này: "${excerpt}"\n\nViết đúng 3 câu hỏi ngắn mà người dùng có thể hỏi tiếp theo. Mỗi câu một dòng, không đánh số, không dấu gạch đầu dòng. Chỉ dùng thông tin và chủ đề đã xuất hiện trong đoạn trên.`,
    };
  }
  return {
    systemPrompt:
      'You are a skincare assistant. Generate concise follow-up questions that stay close to the conversation and do not introduce new topics.',
    userContent: `Based on this skincare conversation: "${excerpt}"\n\nWrite exactly 3 short follow-up questions the user might ask next. One per line, no numbering, no bullet points. Use only topics already present in the excerpt.`,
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
    if (!hasAcne) {
      return 'Kết quả quét: không phát hiện mụn rõ ràng. Trấn an người dùng ngắn gọn, chỉ đề cập hướng dẫn chăm sóc da nhẹ nhàng, không thêm kết luận không có căn cứ.';
    }
    return `Dữ liệu quét mụn (bắt buộc giữ nguyên đúng tên loại mụn và % như đã cho, không tự thay đổi hay thêm bớt): phát hiện ${count} vùng mụn. Loại mụn chính: ${summaryTypes}.\n\nDựa ĐÚNG vào dữ liệu trên, tóm tắt ngắn gọn. Quy tắc bắt buộc: chỉ nhắc đến tên loại mụn và % có trong dữ liệu, không tự thêm nguyên nhân suy đoán, không thêm routine cụ thể nếu dữ liệu không hỗ trợ, không thay đổi con số. Luôn ghi lưu ý kết quả chỉ mang tính tham khảo.`;
  }
  if (!hasAcne) {
    return 'Scan result: no clear acne pattern detected. Reassure the user briefly, mention only general low-risk skincare guidance, and avoid adding unsupported conclusions.';
  }
  return `Scan data (keep all acne type names and percentages exactly as given — do not alter, invent, or add any new types or numbers): ${count} acne zones detected. Main types: ${summaryTypes}.\n\nUsing ONLY the data above, write a brief overview. Rules: only reference type names and percentages shown; do not invent exact causes, severity, timelines, or treatment plans; do not change any number. Always include a note that results are for reference only.`;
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
    return `Dữ liệu vùng mụn (bắt buộc giữ nguyên đúng tên phân loại và % như đã cho, không tự thay đổi hay thêm bớt): bộ quét phát hiện vùng này với độ tin cậy ${confidence}%. Phân loại: ${types}.\n\nDựa ĐÚNG vào dữ liệu trên để phân tích. Quy tắc bắt buộc: chỉ nhắc đến tên phân loại và % có trong dữ liệu, không tự thêm chẩn đoán, không thêm phác đồ điều trị cụ thể, không thay đổi con số. Nếu chưa đủ chắc chắn, hãy nói rõ. Luôn ghi lưu ý kết quả chỉ mang tính tham khảo.`;
  }
  return `Zone data (keep all classification names and percentages exactly as given — do not alter, invent, or add any new types or numbers): scanner detected this zone with ${confidence}% confidence. Classifications: ${types}.\n\nAnalyze using ONLY the data above. Rules: only reference classification names and percentages shown; do not invent a diagnosis, detailed treatment plan, or additional acne types; do not change any number. If certainty is limited, state that clearly. Always include a note that results are for reference only.`;
}

// ── Home subtitle prompt ──────────────────────────────────────────────

export function buildHomeSubtitlePrompt(
  language: string = 'en',
  _reasoning: boolean = false,
): {
  systemPrompt: string;
  userContent: string;
} {
  if (language === 'vi') {
    return {
      systemPrompt:
        'Bạn là Acnoryx AI, trợ lý da liễu. Sinh câu ngắn gọn về chăm sóc da. Suy nghĩ trong <think>...</think> rồi trả ra câu cuối cùng.',
      userContent:
        'Viết 1 câu ngắn gọn về chăm sóc da hoặc mụn, dùng làm subtitle trang chủ. Chỉ viết 1 câu, không đánh số, không emoji.',
    };
  }
  return {
    systemPrompt:
      'You are Acnoryx AI, skincare assistant. Generate a short skincare tip. Reason inside <think>...</think> then return the final sentence.',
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
  // Use a dedicated system prompt without the medical disclaimer —
  // the history summary is shown inline on the Home screen where a disclaimer is unhelpful.
  const reasoningNote = reasoning
    ? ' Reason carefully. Put your reasoning inside <think>...</think>, then provide the final answer after the closing tag.'
    : ' Do not output hidden reasoning. Return only the final answer.';
  const sys =
    language === 'vi'
      ? `Bạn là Acnoryx AI, trợ lý da liễu trong ứng dụng quét mụn Acnoryx. Chuyên môn: các loại mụn, nguyên nhân, cách chăm sóc. Tóm tắt dữ liệu lịch sử quét mụn được cung cấp. Hãy rõ ràng, bình tĩnh và hữu ích. Dùng markdown: ## tiêu đề, - gạch đầu dòng, **in đậm** cho thuật ngữ quan trọng. Không dùng markdown blockquote (>). Không thêm lưu ý, disclaimer, cảnh báo hay nhắc nhở y tế. Không xuất mã lập trình, thuộc tính style, hay tên biến kỹ thuật. Respond in Vietnamese.${reasoningNote}`
      : `You are Acnoryx AI, a dermatology assistant in the Acnoryx acne scanner app. Your expertise: acne types, causes, treatments, skincare routines. Summarize the provided acne scan history data. Be clear, calm, and helpful. Use markdown: ## headings, - bullets, **bold** for key terms. Do not use markdown blockquotes (>). Do not add any disclaimer, medical note, or warning. Do not output code, style properties, or technical variable names.${reasoningNote}`;
  if (language === 'vi') {
    return {
      systemPrompt: sys,
      userContent: `Dữ liệu lịch sử quét mụn (bắt buộc giữ nguyên tên loại mụn và % chính xác như đã cho, không tự thay đổi hay thêm bớt): ${historySummary}\n\nDựa ĐÚNG vào dữ liệu trên, tóm tắt xu hướng mụn trong 2-3 câu. Quy tắc bắt buộc: chỉ nhắc đến tên loại mụn và phần trăm có trong dữ liệu, không tự thêm loại mụn khác, không thay đổi con số, không thêm lưu ý hay disclaimer. Nếu chỉ có 1 lần quét, nhận xét nhanh về kết quả đó và khuyến khích quét thêm.`,
    };
  }
  return {
    systemPrompt: sys,
    userContent: `Skin scan history data (must keep all acne type names and percentages exactly as given — do not alter, invent, or add any new types or numbers): ${historySummary}\n\nUsing ONLY the data above, summarize the acne trend in 2-3 sentences. Rules: only reference acne type names and percentages that appear verbatim in the data above; do not invent types, change numbers, draw conclusions not directly supported by the data, or add any disclaimer or note.  If only 1 scan, give a quick observation of that result and encourage more scans.`,
  };
}
