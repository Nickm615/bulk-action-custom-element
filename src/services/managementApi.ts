import { ManagementClient } from '@kontent-ai/management-sdk';
import type { ItemInfo, PublishResult } from '../utils/types';

/**
 * Creates a Management API client instance.
 */
const createClient = (environmentId: string, apiKey: string) => {
  return new ManagementClient({
    environmentId,
    apiKey,
    baseUrl: 'https://manage.devkontentmasters.com/v2',
  });
};

/**
 * Fetches item details for the given item IDs.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param itemIds - Array of item IDs to fetch
 * @returns Promise with array of item information
 */
export const fetchItemDetails = async (
  environmentId: string,
  apiKey: string,
  itemIds: ReadonlyArray<string>
): Promise<ReadonlyArray<ItemInfo>> => {
  const client = createClient(environmentId, apiKey);

  const itemDetailsPromises = itemIds.map(async (id) => {
    try {
      const response = await client.viewContentItem().byItemId(id).toPromise();
      return {
        id,
        name: response.data.name,
      };
    } catch (error) {
      console.error(`Failed to fetch item ${id}:`, error);
      return {
        id,
        name: `Unknown (${id})`,
      };
    }
  });

  return Promise.all(itemDetailsPromises);
};

/**
 * Publishes a single content item.
 *
 * @param client - Management API client
 * @param itemId - The item ID to publish
 * @param itemName - The item name (for result tracking)
 * @param languageId - The language ID
 * @returns Promise with publish result
 */
const publishSingleItem = async (
  client: ReturnType<typeof createClient>,
  itemId: string,
  itemName: string,
  languageId: string
): Promise<PublishResult> => {
  try {
    await client
      .publishLanguageVariant()
      .byItemId(itemId)
      .byLanguageId(languageId)
      .withoutData()
      .toPromise();

    return {
      itemId,
      itemName,
      success: true,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      itemId,
      itemName,
      success: false,
      error: errorMessage,
    };
  }
};

/**
 * Publishes multiple items with progress tracking.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param languageId - The language ID
 * @param items - Array of items to publish
 * @param onProgress - Callback function called after each item is processed
 * @returns Promise with array of publish results
 */
export const publishItems = async (
  environmentId: string,
  apiKey: string,
  languageId: string,
  items: ReadonlyArray<ItemInfo>,
  onProgress: (current: number, total: number, result: PublishResult) => void
): Promise<ReadonlyArray<PublishResult>> => {
  const client = createClient(environmentId, apiKey);

  const results: PublishResult[] = [];
  const total = items.length;

  for (const [index, item] of items.entries()) {
    const result = await publishSingleItem(client, item.id, item.name, languageId);
    results.push(result);
    onProgress(index + 1, total, result);
  }

  return results;
};
