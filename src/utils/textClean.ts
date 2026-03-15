/**
 * Text cleaning utilities for LLM output.
 */

/**
 * Clean up excessive whitespace and formatting artifacts from model output.
 * Removes thinking tags, collapses blank lines, trims edges.
 */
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
  // Collapse 3+ newlines to 2
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  // Remove whitespace-only lines
  cleaned = cleaned.replace(/^[ \t]+$/gm, '');
  // Remove leading blank lines
  cleaned = cleaned.replace(/^\n+/, '');
  // Remove trailing blank lines
  cleaned = cleaned.replace(/\n+$/, '');
  return cleaned.trim();
}
