import {
  GenerateResponseParamsType,
  GenerateResponseReturnType,
  ModalInterface,
} from '../../interface/ModalInterface'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { generateObjectResponce } from '../utils'

export class GeminiAI_2_5_flash_lite implements ModalInterface {
  name = 'gemini_2_5_flash_lite_preview_06_17'
  private apiKey: string = ''

  init(apiKey: string) {
    this.apiKey = apiKey
  }

  async generateResponse(
    props: GenerateResponseParamsType
  ): GenerateResponseReturnType {
    try {
      const google = createGoogleGenerativeAI({
        apiKey: this.apiKey,
      })

      // Determine if grounding is needed
      const userPrompt = props.prompt.toLowerCase();
      const needsGrounding =
        userPrompt.includes('youtube') ||
        userPrompt.includes('link') ||
        userPrompt.includes('video') ||
        userPrompt.includes('latest') ||
        userPrompt.includes('news') ||
        userPrompt.includes('who won') ||
        userPrompt.includes('when is') ||
        userPrompt.includes('search') ||
        userPrompt.includes('current') ||
        userPrompt.includes('today') ||
        userPrompt.includes('recent') ||
        userPrompt.includes('related') ||
        userPrompt.includes('site:') ||
        userPrompt.includes('google') ||
        userPrompt.includes('url') ||
        userPrompt.includes('reference') ||
        userPrompt.includes('sources') ||
        userPrompt.includes('does not know') ||
        userPrompt.includes('unknown') ||
        userPrompt.includes('not sure') ||
        userPrompt.includes('find') ||
        userPrompt.includes('web');

      let config = undefined;
      if (needsGrounding) {
        config = {
          tools: [
            { googleSearch: {} },
          ],
        };
      }

      let data = await generateObjectResponce({
        model: google('gemini-2.5-flash-lite-preview-06-17'),
        messages: props.messages,
        systemPrompt: props.systemPrompt,
        prompt: props.prompt,
        extractedCode: props.extractedCode,
        config,
      })

      return {
        error: null,
        success: data.object,
      }
    } catch (error: any) {
      return { error, success: null }
    }
  }
} 