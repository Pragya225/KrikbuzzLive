// LLM client used by every AI feature. Tries Groq first, then Gemini.
// Both offer an OpenAI-compatible API, so one request format works for both.
const PROVIDERS = [
  {
    name: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    keyName: "GROQ_API_KEY",
    model: () => process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  },
  {
    name: "Gemini",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    keyName: "GEMINI_API_KEY",
    model: () => process.env.GEMINI_MODEL || "gemini-3.8-flash",
  },
];

async function callProvider(provider, { system, user, maxTokens, timeoutMs }) {
  const response = await fetch(provider.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env[provider.keyName]}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: provider.model(),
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
    throw new Error(
      `${provider.name} request failed with status ${response.status}`,
    );
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`${provider.name} returned an empty answer`);
  return text;
}

export async function askLLM({
  system,
  user,
  maxTokens = 500,
  timeoutMs = 3000,
}) {
  const available = PROVIDERS.filter((p) => process.env[p.keyName]);
  if (!available.length) throw new Error("No LLM API key is set");

  let lastError;
  for (const provider of available) {
    try {
      return await callProvider(provider, {
        system,
        user,
        maxTokens,
        timeoutMs,
      });
    } catch (err) {
      lastError = err; // try the next provider
    }
  }
  throw lastError;
}
