/**
 * List of valid models that can be used in the application.
 */
export const VALID_MODELS = [
  {
    model: 'gemini-2.5-pro',
    name: 'gemini_2_5_pro',
    display: 'Gemini 2.5 Pro',
  },
  {
    model: 'gemini-2.5-flash',
    name: 'gemini_2_5_flash',
    display: 'Gemini 2.5 Flash',
  },
  {
    model: 'gemini-2.5-flash-lite-preview-06-17',
    name: 'gemini_2_5_flash_lite_preview_06_17',
    display: 'Gemini 2.5 Flash Lite (Fastest, Less reasoning)',
  },
]

/**
 * Type of valid models that can be used in the application.
 */
export type ValidModel = 'gemini_2_5_pro' | 'gemini_2_5_flash' | 'gemini_2_5_flash_lite_preview_06_17'
