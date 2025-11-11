import { ManagementClient } from '@kontent-ai/management-sdk';
import type { ItemInfo, PublishResult, UserInfo, AssignContributorsResult, WorkflowConfig } from '../utils/types';

/**
 * Creates a Management API client instance.
 */
const createClient = (
  environmentId: string,
  apiKey: string,
  subscriptionId?: string
) => {
  return new ManagementClient({
    environmentId,
    apiKey,
    subscriptionId,
    baseUrl: 'https://manage.devkontentmasters.com/v2',
  });
};

/**
 * Creates a Management API client instance for subscription-level operations.
 */
const createSubscriptionClient = (
  subscriptionId: string,
  subscriptionApiKey: string,
  environmentId: string
) => {
  return new ManagementClient({
    environmentId,
    apiKey: subscriptionApiKey,
    subscriptionId,
    baseUrl: 'https://manage.devkontentmasters.com/v2',
  });
};

/**
 * Fetches workflow configuration to get the IDs of special workflow steps.
 * Retrieves the default workflow and extracts published, archived, and scheduled step IDs.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @returns Promise with workflow configuration containing step IDs
 */
export const fetchWorkflowConfig = async (
  environmentId: string,
  apiKey: string
): Promise<WorkflowConfig> => {
  const client = createClient(environmentId, apiKey);

  try {
    const response = await client.listWorkflows().toPromise();

    // Get the first workflow (which is typically the default/main workflow)
    const defaultWorkflow = response.data[0];

    if (!defaultWorkflow) {
      throw new Error('No workflows found');
    }

    // Extract special step IDs
    const publishedStepId = defaultWorkflow.publishedStep.id ?? '';
    const archivedStepId = defaultWorkflow.archivedStep.id ?? '';
    const scheduledStepId = defaultWorkflow.scheduledStep.id ?? '';

    return {
      publishedStepId,
      archivedStepId,
      scheduledStepId,
    };
  } catch (error) {
    console.error('Failed to fetch workflow configuration:', error);
    throw new Error('Failed to fetch workflow configuration');
  }
};

/**
 * Fetches item details for the given item IDs, including contributor information.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param languageId - The language ID to fetch variant details
 * @param itemIds - Array of item IDs to fetch
 * @returns Promise with array of item information including contributors
 */
export const fetchItemDetails = async (
  environmentId: string,
  apiKey: string,
  languageId: string,
  itemIds: ReadonlyArray<string>
): Promise<ReadonlyArray<ItemInfo>> => {
  const client = createClient(environmentId, apiKey);

  const itemDetailsPromises = itemIds.map(async (id) => {
    try {
      // Fetch both item and language variant to get contributors and workflow step
      const [itemResponse, variantResponse] = await Promise.all([
        client.viewContentItem().byItemId(id).toPromise(),
        client.viewLanguageVariant().byItemId(id).byLanguageId(languageId).toPromise(),
      ]);

      return {
        id,
        name: itemResponse.data.name,
        contributorIds: variantResponse.data.contributors?.map((c) => c.id) ?? [],
        workflowStepId: variantResponse.data.workflow.stepIdentifier?.id ?? '',
      };
    } catch (error) {
      console.error(`Failed to fetch item ${id}:`, error);
      return {
        id,
        name: `Unknown (${id})`,
        contributorIds: [],
        workflowStepId: '',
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

/**
 * Fetches users in the subscription filtered by the given environment ID.
 * Only returns users that have access to the specified environment.
 *
 * @param subscriptionId - The subscription ID
 * @param environmentId - The environment ID to filter users by
 * @param subscriptionApiKey - The Subscription API key (required for subscription-level operations)
 * @returns Promise with array of user information for users in the environment
 */
export const fetchProjectUsers = async (
  subscriptionId: string,
  environmentId: string,
  subscriptionApiKey: string
): Promise<ReadonlyArray<UserInfo>> => {
  const client = createSubscriptionClient(subscriptionId, subscriptionApiKey, environmentId);

  try {
    const response = await client.listSubscriptionUsers().toPromise();

    // Filter users to only those that have access to the current environment
    const filteredUsers = response.data.items.filter((user) => {
      // Check if any of the user's projects contain an environment with the matching environmentId
      return user.projects.some((project) =>
        project.environments.some((env) => env.id === environmentId)
      );
    });

    return filteredUsers.map((user) => ({
      id: user.id,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.email,
    }));
  } catch (error) {
    console.error('Failed to fetch subscription users:', error);
    throw new Error('Failed to fetch subscription users');
  }
};

/**
 * Assigns contributors to a single content item.
 *
 * @param client - Management API client
 * @param itemId - The item ID
 * @param itemName - The item name (for result tracking)
 * @param languageId - The language ID
 * @param contributorIds - Array of user IDs to assign as contributors
 * @returns Promise with assignment result
 */
const assignContributorsSingleItem = async (
  client: ReturnType<typeof createClient>,
  itemId: string,
  itemName: string,
  languageId: string,
  contributorIds: ReadonlyArray<string>
): Promise<AssignContributorsResult> => {
  try {
    await client
      .upsertLanguageVariant()
      .byItemId(itemId)
      .byLanguageId(languageId)
      .withData((builder) => {
        return {
          elements: [],
          contributors: contributorIds.map((id) => ({ id })),
        };
      })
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
 * Assigns contributors to multiple items with progress tracking.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param languageId - The language ID
 * @param items - Array of items to assign contributors to
 * @param contributorIds - Array of user IDs to assign as contributors
 * @param onProgress - Callback function called after each item is processed
 * @returns Promise with array of assignment results
 */
export const assignContributorsToItems = async (
  environmentId: string,
  apiKey: string,
  languageId: string,
  items: ReadonlyArray<ItemInfo>,
  contributorIds: ReadonlyArray<string>,
  onProgress: (current: number, total: number, result: AssignContributorsResult) => void
): Promise<ReadonlyArray<AssignContributorsResult>> => {
  const client = createClient(environmentId, apiKey);

  const results: AssignContributorsResult[] = [];
  const total = items.length;

  for (const [index, item] of items.entries()) {
    const result = await assignContributorsSingleItem(
      client,
      item.id,
      item.name,
      languageId,
      contributorIds
    );
    results.push(result);
    onProgress(index + 1, total, result);
  }

  return results;
};
