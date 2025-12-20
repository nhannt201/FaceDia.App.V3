export const API_URL = 'https://fdchat.trungnhan.name.vn/chat'; // API thật của bạn
export const AUTH_TOKEN = 'fBFYbcXZ0n975U5GU8Q4uoPbQEcOaTghkcwn2baYrfgCYyLSMU'; // Token API
export const API_TIMEOUT = 10000; // 10 giây timeout

interface ApiResponse {
  response: string;
  suggested_questions: string[];
}

// Hàm gọi API chatbot
export const callChatApi = async (
  language: string,
  question: string,
): Promise<ApiResponse> => {
  const fetchPromise = fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AUTH_TOKEN}`,
    },
    body: JSON.stringify({ question, language: language ?? 'vi' }),
  }).then(response => {
    if (!response.ok) {
      throw new Error('The bot is busy, please try again later');
    }
    return response.json();
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('The bot is busy, please try again later')),
      API_TIMEOUT,
    ),
  );

  return Promise.race([fetchPromise, timeoutPromise]);
};
