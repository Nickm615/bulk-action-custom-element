import type { CustomAppContext, CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';

export type ItemInfo = {
  readonly id: string;
  readonly name: string;
  readonly contributorIds: ReadonlyArray<string>;
  readonly workflowStepId: string;
};

export type WorkflowConfig = {
  readonly publishedStepId: string;
  readonly archivedStepId: string;
  readonly scheduledStepId: string;
};

export type ItemValidation = {
  readonly itemId: string;
  readonly isValid: boolean;
  readonly errorMessage?: string;
};

export type PublishResult = {
  readonly itemId: string;
  readonly itemName: string;
  readonly success: boolean;
  readonly error?: string;
};

export type PublishProgress = {
  readonly current: number;
  readonly total: number;
  readonly results: ReadonlyArray<PublishResult>;
};

export type ActionType = 'publish' | 'assignContributors';

export type UserInfo = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
};

export type AssignContributorsResult = {
  readonly itemId: string;
  readonly itemName: string;
  readonly success: boolean;
  readonly error?: string;
};

export type AssignContributorsProgress = {
  readonly current: number;
  readonly total: number;
  readonly results: ReadonlyArray<AssignContributorsResult>;
};

/**
 * Type guard to check if context is an ItemListingContext
 */
export const isItemListingContext = (
  context: CustomAppContext
): context is CustomAppItemListingContext => {
  return context.currentPage === 'contentInventory';
};
