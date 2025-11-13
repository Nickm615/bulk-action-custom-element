import type { ItemInfo, ItemValidation, ActionType, WorkflowConfig } from './types';

/**
 * Validation rule function that checks if an item is valid for a specific action
 */
type ValidationRule = (item: ItemInfo, workflowConfig: WorkflowConfig) => {
  readonly isValid: boolean;
  readonly errorMessage?: string;
};

/**
 * Validation rules for the 'assignContributors' action
 * Items in published or archived workflow steps cannot have assigned contributors
 */
const assignContributorsRules: ReadonlyArray<ValidationRule> = [
  (item: ItemInfo, workflowConfig: WorkflowConfig) => {
    const isPublished = item.workflowStepId === workflowConfig.publishedStepId;
    const isArchived = item.workflowStepId === workflowConfig.archivedStepId;

    if (isPublished) {
      return {
        isValid: false,
        errorMessage: 'Cannot assign contributors to published items',
      };
    }

    if (isArchived) {
      return {
        isValid: false,
        errorMessage: 'Cannot assign contributors to archived items',
      };
    }

    return { isValid: true };
  },
];

/**
 * Validation rules for the 'clone' action
 * Clone action has no restrictions - all items can be cloned
 */
const cloneRules: ReadonlyArray<ValidationRule> = [];

/**
 * Validation rules for the 'assignTaxonomy' action
 * Items must have the same content type and cannot be published or archived
 */
const assignTaxonomyRules: ReadonlyArray<ValidationRule> = [
  (item: ItemInfo, workflowConfig: WorkflowConfig) => {
    const isPublished = item.workflowStepId === workflowConfig.publishedStepId;
    const isArchived = item.workflowStepId === workflowConfig.archivedStepId;

    if (isPublished) {
      return {
        isValid: false,
        errorMessage: 'Cannot assign taxonomy to published items',
      };
    }

    if (isArchived) {
      return {
        isValid: false,
        errorMessage: 'Cannot assign taxonomy to archived items',
      };
    }

    return { isValid: true };
  },
];

/**
 * Configurable validation rules per action type
 * Add new actions here with their validation rules
 */
const actionValidationRules: Record<ActionType, ReadonlyArray<ValidationRule>> = {
  assignContributors: assignContributorsRules,
  clone: cloneRules,
  assignTaxonomy: assignTaxonomyRules,
};

/**
 * Validates a single item against all rules for the given action
 */
const validateItem = (
  item: ItemInfo,
  action: ActionType,
  workflowConfig: WorkflowConfig
): ItemValidation => {
  const rules = actionValidationRules[action];

  // Run all validation rules for this action
  const validationResults = rules.map((rule) => rule(item, workflowConfig));

  // Find the first failed validation
  const failedValidation = validationResults.find((result) => !result.isValid);

  if (failedValidation) {
    return {
      itemId: item.id,
      isValid: false,
      errorMessage: failedValidation.errorMessage,
    };
  }

  return {
    itemId: item.id,
    isValid: true,
  };
};

/**
 * Validates multiple items for the given action
 * Returns a map of item ID to validation result
 */
export const validateItems = (
  items: ReadonlyArray<ItemInfo>,
  action: ActionType,
  workflowConfig: WorkflowConfig
): ReadonlyMap<string, ItemValidation> => {
  const validations = items.map((item) => validateItem(item, action, workflowConfig));
  return new Map(validations.map((v) => [v.itemId, v]));
};

/**
 * Gets the count of items that failed validation
 */
export const getInvalidItemsCount = (
  validations: ReadonlyMap<string, ItemValidation>
): number => {
  return Array.from(validations.values()).filter((v) => !v.isValid).length;
};

/**
 * Checks if all items passed validation
 */
export const areAllItemsValid = (
  validations: ReadonlyMap<string, ItemValidation>
): boolean => {
  return getInvalidItemsCount(validations) === 0;
};

/**
 * Checks if all items have the same content type
 */
export const allItemsHaveSameType = (
  items: ReadonlyArray<ItemInfo>
): boolean => {
  if (items.length === 0) {
    return true;
  }

  const firstTypeId = items[0].typeId;
  return items.every((item) => item.typeId === firstTypeId);
};

/**
 * Gets the common type ID from items (returns null if items have different types)
 */
export const getCommonTypeId = (
  items: ReadonlyArray<ItemInfo>
): string | null => {
  if (items.length === 0) {
    return null;
  }

  if (!allItemsHaveSameType(items)) {
    return null;
  }

  return items[0].typeId;
};
