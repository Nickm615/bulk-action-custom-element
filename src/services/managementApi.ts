import { ManagementClient, TaxonomyModels } from '@kontent-ai/management-sdk';
import type { ItemInfo, UserInfo, AssignContributorsResult, WorkflowConfig, CollectionInfo, CloneResult, ContentTypeInfo, TaxonomyElement, TaxonomyGroupInfo, TaxonomyTerm, AssignTaxonomyResult } from '../utils/types';

// Get API base URL from environment variable or use default dev endpoint
const API_BASE_URL = import.meta.env.VITE_KONTENT_API_BASE_URL || 'https://manage.devkontentmasters.com/v2';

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
    baseUrl: API_BASE_URL,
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
    baseUrl: API_BASE_URL,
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
        collectionId: itemResponse.data.collection.id ?? '',
        typeId: itemResponse.data.type.id ?? '',
      };
    } catch (error) {
      console.error(`Failed to fetch item ${id}:`, error);
      return {
        id,
        name: `Unknown (${id})`,
        contributorIds: [],
        workflowStepId: '',
        collectionId: '',
        typeId: '',
      };
    }
  });

  return Promise.all(itemDetailsPromises);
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

/**
 * Fetches all collections in the environment.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @returns Promise with array of collection information
 */
export const fetchCollections = async (
  environmentId: string,
  apiKey: string
): Promise<ReadonlyArray<CollectionInfo>> => {
  const client = createClient(environmentId, apiKey);

  try {
    const response = await client.listCollections().toPromise();

    return response.data.collections.map((collection) => ({
      id: collection.id,
      name: collection.name,
      codename: collection.codename,
    }));
  } catch (error) {
    console.error('Failed to fetch collections:', error);
    throw new Error('Failed to fetch collections');
  }
};

/**
 * Clones a single content item to a target collection.
 *
 * @param client - Management API client
 * @param itemId - The source item ID
 * @param itemName - The item name (for result tracking)
 * @param sourceLanguageId - The source language ID
 * @param targetCollectionId - The target collection ID
 * @param copyAllVariants - Whether to copy all language variants or just the current one
 * @param languageIds - Array of all language IDs (needed when copyAllVariants is true)
 * @returns Promise with clone result
 */
const cloneSingleItem = async (
  client: ReturnType<typeof createClient>,
  itemId: string,
  itemName: string,
  sourceLanguageId: string,
  targetCollectionId: string,
  copyAllVariants: boolean,
  languageIds: ReadonlyArray<string>
): Promise<CloneResult> => {
  try {
    // 1. Get the source item details
    const sourceItem = await client.viewContentItem().byItemId(itemId).toPromise();

    // 2. Create new item in target collection with a unique name
    const newItemName = `${sourceItem.data.name} (Copy)`;
    const newItem = await client
      .addContentItem()
      .withData({
        name: newItemName,
        type: { id: sourceItem.data.type.id },
        collection: { id: targetCollectionId },
      })
      .toPromise();

    // 3. Copy language variant(s)
    const languagesToCopy = copyAllVariants ? languageIds : [sourceLanguageId];

    for (const languageId of languagesToCopy) {
      try {
        // Get source variant
        const sourceVariant = await client
          .viewLanguageVariant()
          .byItemId(itemId)
          .byLanguageId(languageId)
          .toPromise();

        // Upsert variant to new item
        await client
          .upsertLanguageVariant()
          .byItemId(newItem.data.id)
          .byLanguageId(languageId)
          .withData((builder) => ({
            elements: sourceVariant.data.elements as any,
          }))
          .toPromise();
      } catch (variantError) {
        // If a variant doesn't exist for this language, skip it
        console.warn(`Variant for language ${languageId} not found, skipping`);
      }
    }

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
 * Clones multiple items to a target collection with progress tracking.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param sourceLanguageId - The source language ID
 * @param items - Array of items to clone
 * @param targetCollectionId - The target collection ID
 * @param copyAllVariants - Whether to copy all language variants or just the current one
 * @param onProgress - Callback function called after each item is processed
 * @returns Promise with array of clone results
 */
export const cloneItemsToCollection = async (
  environmentId: string,
  apiKey: string,
  sourceLanguageId: string,
  items: ReadonlyArray<ItemInfo>,
  targetCollectionId: string,
  copyAllVariants: boolean,
  onProgress: (current: number, total: number, result: CloneResult) => void
): Promise<ReadonlyArray<CloneResult>> => {
  const client = createClient(environmentId, apiKey);

  // Fetch all languages if we need to copy all variants
  let languageIds: ReadonlyArray<string> = [sourceLanguageId];
  if (copyAllVariants) {
    try {
      const languagesResponse = await client.listLanguages().toPromise();
      languageIds = languagesResponse.data.items.map((lang) => lang.id);
    } catch (error) {
      console.error('Failed to fetch languages:', error);
      // Fallback to just the source language
    }
  }

  const results: CloneResult[] = [];
  const total = items.length;

  for (const [index, item] of items.entries()) {
    const result = await cloneSingleItem(
      client,
      item.id,
      item.name,
      sourceLanguageId,
      targetCollectionId,
      copyAllVariants,
      languageIds
    );
    results.push(result);
    onProgress(index + 1, total, result);
  }

  return results;
};

/**
 * Fetches content type details including taxonomy elements.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param typeId - The content type ID
 * @returns Promise with content type information including taxonomy elements
 */
export const fetchContentType = async (
  environmentId: string,
  apiKey: string,
  typeId: string
): Promise<ContentTypeInfo> => {
  const client = createClient(environmentId, apiKey);

  try {
    const response = await client.viewContentType().byTypeId(typeId).toPromise();

    // Filter elements to only taxonomy elements
    const taxonomyElements: TaxonomyElement[] = response.data.elements
      .filter((element) => element.type === 'taxonomy')
      .map((element) => ({
        id: element.id ?? '',
        name: element.name ?? '',
        codename: element.codename ?? '',
        taxonomyGroupId: element.taxonomy_group.id ?? '',
      }));

    return {
      id: response.data.id,
      name: response.data.name,
      codename: response.data.codename,
      taxonomyElements,
    };
  } catch (error) {
    console.error('Failed to fetch content type:', error);
    throw new Error('Failed to fetch content type');
  }
};

/**
 * Recursively maps taxonomy terms from the API response to our TaxonomyTerm type.
 */
const mapTaxonomyTerms = (terms: ReadonlyArray<TaxonomyModels.Taxonomy>): ReadonlyArray<TaxonomyTerm> => {
  return terms.map((term) => ({
    id: term.id,
    name: term.name,
    codename: term.codename,
    terms: term.terms ? mapTaxonomyTerms(term.terms) : [],
  }));
};

/**
 * Fetches taxonomy group details including all terms with their hierarchy.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param taxonomyGroupId - The taxonomy group ID
 * @returns Promise with taxonomy group information including hierarchical terms
 */
export const fetchTaxonomyGroup = async (
  environmentId: string,
  apiKey: string,
  taxonomyGroupId: string
): Promise<TaxonomyGroupInfo> => {
  const client = createClient(environmentId, apiKey);

  try {
    // Use the listTaxonomies method and filter for the specific taxonomy
    const response = await client.listTaxonomies().toPromise();
    const taxonomy = response.data.items.find((t) => t.id === taxonomyGroupId);

    if (!taxonomy) {
      throw new Error(`Taxonomy with ID ${taxonomyGroupId} not found`);
    }

    return {
      id: taxonomy.id,
      name: taxonomy.name,
      codename: taxonomy.codename,
      terms: mapTaxonomyTerms(taxonomy.terms),
    };
  } catch (error) {
    console.error('Failed to fetch taxonomy group:', error);
    throw new Error('Failed to fetch taxonomy group');
  }
};

/**
 * Assigns taxonomy terms to a single content item.
 *
 * @param client - Management API client
 * @param itemId - The item ID
 * @param itemName - The item name (for result tracking)
 * @param languageId - The language ID
 * @param elementCodename - The codename of the taxonomy element to update
 * @param termIds - Array of term IDs to assign
 * @param shouldOverride - Whether to override existing values (true) or append (false)
 * @returns Promise with assignment result
 */
const assignTaxonomySingleItem = async (
  client: ReturnType<typeof createClient>,
  itemId: string,
  itemName: string,
  languageId: string,
  elementCodename: string,
  termIds: ReadonlyArray<string>,
  shouldOverride: boolean
): Promise<AssignTaxonomyResult> => {
  try {
    // If we're appending, we need to fetch the current values first
    let finalTermIds = termIds;

    if (!shouldOverride) {
      const currentVariant = await client
        .viewLanguageVariant()
        .byItemId(itemId)
        .byLanguageId(languageId)
        .toPromise();

      // Find the taxonomy element in the current variant
      const taxonomyElement = currentVariant.data.elements.find(
        (el) => el.element.codename === elementCodename
      );

      if (taxonomyElement && taxonomyElement.value && Array.isArray(taxonomyElement.value)) {
        const existingTermIds = taxonomyElement.value.map((term) => term.id).filter((id): id is string => id !== undefined);
        // Merge existing and new term IDs, removing duplicates
        const mergedTermIds = [...new Set([...existingTermIds, ...termIds])];
        finalTermIds = mergedTermIds;
      }
    }

    await client
      .upsertLanguageVariant()
      .byItemId(itemId)
      .byLanguageId(languageId)
      .withData((builder) => {
        return {
          elements: [
            {
              element: {
                codename: elementCodename,
              },
              value: finalTermIds.map((id) => ({ id })),
            },
          ],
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
 * Assigns taxonomy terms to multiple items with progress tracking.
 *
 * @param environmentId - The environment ID
 * @param apiKey - The Management API key
 * @param languageId - The language ID
 * @param items - Array of items to assign taxonomy to
 * @param elementCodename - The codename of the taxonomy element to update
 * @param termIds - Array of term IDs to assign
 * @param shouldOverride - Whether to override existing values (true) or append (false)
 * @param onProgress - Callback function called after each item is processed
 * @returns Promise with array of assignment results
 */
export const assignTaxonomyToItems = async (
  environmentId: string,
  apiKey: string,
  languageId: string,
  items: ReadonlyArray<ItemInfo>,
  elementCodename: string,
  termIds: ReadonlyArray<string>,
  shouldOverride: boolean,
  onProgress: (current: number, total: number, result: AssignTaxonomyResult) => void
): Promise<ReadonlyArray<AssignTaxonomyResult>> => {
  const client = createClient(environmentId, apiKey);

  const results: AssignTaxonomyResult[] = [];
  const total = items.length;

  for (const [index, item] of items.entries()) {
    const result = await assignTaxonomySingleItem(
      client,
      item.id,
      item.name,
      languageId,
      elementCodename,
      termIds,
      shouldOverride
    );
    results.push(result);
    onProgress(index + 1, total, result);
  }

  return results;
};
