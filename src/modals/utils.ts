import { ChatHistoryParsed } from '@/interface/chatHistory'
import { outputSchema } from '@/schema/modeOutput'
import { generateObject, GenerateObjectResult, LanguageModelV1 } from 'ai'

/**
 * Generates an object response based on the provided parameters.
 *
 * @param {Object} params - The parameters for generating the object response.
 * @param {ChatHistoryParsed[] | []} params.messages - The chat history messages.
 * @param {string} params.systemPrompt - The system prompt to use.
 * @param {string} params.prompt - The user prompt to use.
 * @param {string} [params.extractedCode] - Optional extracted code to include in the messages.
 * @param {LanguageModelV1} params.model - The language model to use.
 * @returns {Promise<GenerateObjectResult>} A promise that resolves with the generated object response.
 */
export const generateObjectResponce = async ({
  messages,
  systemPrompt,
  prompt,
  extractedCode,
  model,
  config,
}: {
  messages: ChatHistoryParsed[] | []
  systemPrompt: string
  prompt: string
  extractedCode?: string
  model: LanguageModelV1
  config?: any
}): Promise<
  GenerateObjectResult<{
    feedback: string
    hints?: string[] | undefined
    snippet?: string | undefined
    programmingLanguage?: string | undefined
  }>
> => {
  const data = await generateObject({
    model: model,
    schema: outputSchema,
    output: 'object',
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'system',
        content: `extractedCode (this code is writen by user): ${extractedCode}`,
      },
      ...messages,
      { role: 'user', content: prompt },
    ],
    ...(config ? { config } : {}),
  })

  // Clean markdown formatting from the response
  if (data.object && data.object.feedback) {
    data.object.feedback = data.object.feedback
      .replace(/\*\*(.*?)\*\*/g, '$1') // Remove **bold** formatting
      .replace(/__(.*?)__/g, '$1') // Remove __bold__ formatting
      .replace(/\*(.*?)\*/g, '$1') // Remove *italic* formatting
      .replace(/_(.*?)_/g, '$1'); // Remove _italic_ formatting
  }

  return data
}
