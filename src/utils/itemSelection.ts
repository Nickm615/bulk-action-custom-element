import type { CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';

/**
 * Calculates the list of selected item IDs based on the item listing context.
 *
 * @param context - The item listing context from the Custom App SDK
 * @returns Array of selected item IDs
 */
export const calculateSelectedItemIds = (context: CustomAppItemListingContext): ReadonlyArray<string> => {
  const { selectAll, selectedItemIds, unselectedItemIds } = context.itemListingSelection;

  return selectAll ? context.itemListingLoadedIds.filter((id: string) => !selectedItemIds.includes(id)) : selectedItemIds;
};
