import type { CustomAppContext, CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';

export type ItemInfo = {
  readonly id: string;
  readonly name: string;
  readonly contributorIds: ReadonlyArray<string>;
  readonly workflowStepId: string;
  readonly collectionId: string;
  readonly typeId: string;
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

export type ActionType = 'assignContributors' | 'clone' | 'assignTaxonomy';

export type ActionResult = {
  readonly itemId: string;
  readonly itemName: string;
  readonly success: boolean;
  readonly error?: string;
};

export type ActionProgress = {
  readonly current: number;
  readonly total: number;
  readonly results: ReadonlyArray<ActionResult>;
};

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

export type CollectionInfo = {
  readonly id: string;
  readonly name: string;
  readonly codename: string;
};

export type CloneResult = {
  readonly itemId: string;
  readonly itemName: string;
  readonly success: boolean;
  readonly error?: string;
};

export type CloneProgress = {
  readonly current: number;
  readonly total: number;
  readonly results: ReadonlyArray<CloneResult>;
};

export type TaxonomyTerm = {
  readonly id: string;
  readonly name: string;
  readonly codename: string;
  readonly terms: ReadonlyArray<TaxonomyTerm>;
};

export type TaxonomyGroupInfo = {
  readonly id: string;
  readonly name: string;
  readonly codename: string;
  readonly terms: ReadonlyArray<TaxonomyTerm>;
};

export type TaxonomyElement = {
  readonly id: string;
  readonly name: string;
  readonly codename: string;
  readonly taxonomyGroupId: string;
};

export type ContentTypeInfo = {
  readonly id: string;
  readonly name: string;
  readonly codename: string;
  readonly taxonomyElements: ReadonlyArray<TaxonomyElement>;
};

export type AssignTaxonomyResult = {
  readonly itemId: string;
  readonly itemName: string;
  readonly success: boolean;
  readonly error?: string;
};

export type AssignTaxonomyProgress = {
  readonly current: number;
  readonly total: number;
  readonly results: ReadonlyArray<AssignTaxonomyResult>;
};

/**
 * Type guard to check if context is an ItemListingContext
 */
export const isItemListingContext = (
  context: CustomAppContext
): context is CustomAppItemListingContext => {
  return context.currentPage === 'contentInventory';
};
