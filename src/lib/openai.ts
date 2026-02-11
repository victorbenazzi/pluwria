import OpenAI from 'openai';

let openaiClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY!,
    });
  }
  return openaiClient;
}

export async function generateMessage(
  systemPrompt: string,
  userPromptTemplate: string,
  variables: Record<string, string>,
  model: string = 'gpt-4o-mini',
  temperature: number = 0.7,
  styleRules?: string | null
): Promise<string> {
  const client = getOpenAIClient();

  let userPrompt = userPromptTemplate;
  for (const [key, value] of Object.entries(variables)) {
    userPrompt = userPrompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }

  let fullSystemPrompt = systemPrompt;
  if (styleRules) {
    fullSystemPrompt += `\n\nStyle rules:\n${styleRules}`;
  }

  const maxRetries = 3;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        temperature,
        messages: [
          { role: 'system', content: fullSystemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 1000,
      });

      return response.choices[0]?.message?.content ?? '';
    } catch (error: unknown) {
      if (attempt === maxRetries - 1) throw error;
      const err = error as { status?: number };
      if (err.status === 429) {
        await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * 1000));
        continue;
      }
      throw error;
    }
  }

  throw new Error('Failed to generate message after retries');
}
