import { observeCustomAppContext, type CustomAppContext } from '@kontent-ai/custom-app-sdk';

/**
 * Subscribes to Custom App context changes.
 *
 * @param callback - Function to be called when context changes
 * @returns Promise with the initial context and unsubscribe function
 */
export const subscribeToContext = async (
  callback: (context: CustomAppContext) => void
) => {
  const result = await observeCustomAppContext(callback);

  if (result.isError) {
    throw new Error(`Failed to observe context: ${result.description}`);
  }

  return {
    context: result.context,
    unsubscribe: result.unsubscribe,
  };
};
