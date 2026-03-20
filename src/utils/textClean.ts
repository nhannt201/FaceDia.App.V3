/**
 * Text cleaning utilities for LLM output.
 */

/**
 * Remove common Markdown formatting characters from a plain-text string.
 * Used to sanitize LLM-generated text before rendering in chips/buttons.
 */
export function stripMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, '') // # headings
    .replace(/\*\*([^*]+)\*\*/g, '$1') // **bold**
    .replace(/\*([^*]+)\*/g, '$1') // *italic*
    .replace(/`([^`]+)`/g, '$1') // `code`
    .replace(/^[-•*]\s/gm, '') // bullet lists
    .replace(/^\d+[.)]\s/gm, '') // numbered lists
    .replace(/^>\s?/gm, '') // blockquotes
    .replace(/\n+/g, ' ') // collapse all newlines to space
    .replace(/\s{2,}/g, ' ') // collapse excess spaces
    .trim();
}

/**
 * Clean up excessive whitespace and formatting artifacts from model output.
 * Removes thinking tags, collapses blank lines, trims edges.
 */
export function stripChineseCharacters(text: string): string {
  return text.replace(
    /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3000-\u303F\u31C0-\u31EF]/g,
    '',
  );
}

export function cleanResponse(text: string): string {
  let cleaned = text;
  // Remove thinking tags (paired)
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/g, '');
  // Remove unclosed <think> at end
  cleaned = cleaned.replace(/<think>[\s\S]*/g, '');
  // Handle bare </think> without opening tag: strip everything before it
  if (cleaned.includes('</think>')) {
    cleaned = cleaned.substring(
      cleaned.lastIndexOf('</think>') + '</think>'.length,
    );
  }
  // Strip CJK/Han characters that sometimes leak into model output.
  cleaned = stripChineseCharacters(cleaned);
  // Collapse 3+ newlines to 2
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  // Remove whitespace-only lines
  cleaned = cleaned.replace(/^[ \t]+$/gm, '');
  // Collapse excess spaces left behind after character removal.
  cleaned = cleaned.replace(/[ \t]{2,}/g, ' ');
  // Remove leading blank lines
  cleaned = cleaned.replace(/^\n+/, '');
  // Remove trailing blank lines
  cleaned = cleaned.replace(/\n+$/, '');
  return cleaned.trim();
}
