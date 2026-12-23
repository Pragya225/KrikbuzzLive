// Small client for the Groq chat completions API. Used by every AI feature.
const URL = "https://api.groq.com/openai/v1/chat/completions";

export async function askLLM({
  system,
  user,
  maxTokens = 500,
  timeoutMs = 3000,
}) {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is missing");

  const response = await fetch(URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
      temperature: 0,
      reasoning_effort: "low",
      max_completion_tokens: maxTokens, // includes the model's reasoning tokens
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs), // never wait forever
  });

  if (!response.ok) {
    throw new Error(`LLM request failed with status ${response.status}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("LLM returned an empty answer");
  return text;
}
