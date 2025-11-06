import type { CustomAppContext, CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';

export type ItemInfo = {
  readonly id: string;
  readonly name: string;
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

/**
 * Type guard to check if context is an ItemListingContext
 */
export const isItemListingContext = (
  context: CustomAppContext
): context is CustomAppItemListingContext => {
  return context.currentPage === 'contentInventory';
};
