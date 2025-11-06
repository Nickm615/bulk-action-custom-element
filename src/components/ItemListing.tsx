import { type Component, createSignal, createEffect, Show } from 'solid-js';
import type { CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';
import { calculateSelectedItemIds } from '../utils/itemSelection';
import { fetchItemDetails, publishItems } from '../services/managementApi';
import type { ItemInfo, PublishProgress, PublishResult } from '../utils/types';
import { PublishButton } from './PublishButton';
import { ItemList } from './ItemList';
import { ProgressBar } from './ProgressBar';
import styles from './ItemListing.module.css';

type ItemListingProps = {
  readonly context: CustomAppItemListingContext;
};

export const ItemListing: Component<ItemListingProps> = (props) => {
  const [items, setItems] = createSignal<ReadonlyArray<ItemInfo>>([]);
  const [loading, setLoading] = createSignal(true);
  const [publishing, setPublishing] = createSignal(false);
  const [progress, setProgress] = createSignal<PublishProgress | null>(null);

  const apiKey = import.meta.env.VITE_KONTENT_MANAGEMENT_API_KEY;

  // Load item details whenever the context changes
  createEffect(() => {
    const selectedIds = calculateSelectedItemIds(props.context);

    if (selectedIds.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchItemDetails(props.context.environmentId, apiKey, selectedIds)
      .then(setItems)
      .catch((error) => {
        console.error('Failed to fetch item details:', error);
        setItems([]);
      })
      .finally(() => setLoading(false));
  });

  const handlePublish = async () => {
    const currentItems = items();
    if (currentItems.length === 0 || publishing()) {
      return;
    }

    setPublishing(true);
    setProgress({
      current: 0,
      total: currentItems.length,
      results: [],
    });

    try {
      await publishItems(
        props.context.environmentId,
        apiKey,
        props.context.languageId,
        currentItems,
        (current: number, total: number, result: PublishResult) => {
          setProgress((prev) => ({
            current,
            total,
            results: prev ? [...prev.results, result] : [result],
          }));
        }
      );
    } catch (error) {
      console.error('Publishing failed:', error);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div class={styles.container}>
      <h2 class={styles.title}>Bulk Publish Items</h2>

      <Show when={!apiKey}>
        <div class={styles.error}>
          <p>⚠️ Management API key is not configured.</p>
          <p>Please set VITE_KONTENT_MANAGEMENT_API_KEY in your .env file.</p>
        </div>
      </Show>

      <Show when={apiKey}>
        <Show when={loading()}>
          <p class={styles.loading}>Loading item details...</p>
        </Show>

        <Show when={!loading() && items().length === 0}>
          <p class={styles.noItems}>No items selected. Please select items in the content inventory.</p>
        </Show>

        <Show when={!loading() && items().length > 0}>
          <PublishButton
            onClick={handlePublish}
            disabled={publishing()}
            itemCount={items().length}
          />

          <Show when={progress()}>
            {(progressData) => <ProgressBar progress={progressData()} />}
          </Show>

          <ItemList items={items()} />
        </Show>
      </Show>
    </div>
  );
};
