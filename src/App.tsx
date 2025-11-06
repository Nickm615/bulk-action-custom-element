import { type Component, createSignal, onMount, onCleanup, Show } from 'solid-js';
import type { CustomAppContext, CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';
import { subscribeToContext } from './services/sdk';
import { ItemListing } from './components/ItemListing';
import { UnsupportedPage } from './components/UnsupportedPage';
import { isItemListingContext } from './utils/types';
import styles from './App.module.css';

const App: Component = () => {
  const [context, setContext] = createSignal<CustomAppContext | null>(null);
  const [error, setError] = createSignal<string | null>(null);

  onMount(async () => {
    try {
      const { context: initialContext } = await subscribeToContext(setContext);
      setContext(initialContext);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      console.error('Failed to subscribe to context:', err);
    }
  });

  return (
    <div class={styles.app}>
      <Show when={error()}>
        {(errorMsg) => (
          <div class={styles.error}>
            <h2>Error</h2>
            <p>{errorMsg()}</p>
          </div>
        )}
      </Show>

      <Show when={!error()}>
        <Show when={context()?.currentPage === 'contentInventory'}>
          <ItemListing context={context() as CustomAppItemListingContext} />
        </Show>
        <Show when={context() && context()?.currentPage !== 'contentInventory'}>
          <UnsupportedPage context={context() as CustomAppContext} />
        </Show>
      </Show>

      <Show when={!error() && !context()}>
        <div class={styles.loading}>Loading...</div>
      </Show>
    </div>
  );
};

export default App;
