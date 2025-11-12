import { type Component, For, createSignal, createMemo, Show } from 'solid-js';
import type { CollectionInfo } from '../utils/types';
import styles from './CloneModal.module.css';

type CloneModalProps = {
  readonly collections: ReadonlyArray<CollectionInfo>;
  readonly disabledCollectionIds: ReadonlyArray<string>;
  readonly onConfirm: (targetCollectionId: string, copyAllVariants: boolean) => void;
  readonly onCancel: () => void;
};

export const CloneModal: Component<CloneModalProps> = (props) => {
  const [selectedCollectionId, setSelectedCollectionId] = createSignal<string | null>(null);
  const [copyAllVariants, setCopyAllVariants] = createSignal(true);

  const disabledCollectionIdsSet = createMemo(() => new Set(props.disabledCollectionIds));

  const availableCollections = createMemo(() =>
    props.collections.filter((c) => !disabledCollectionIdsSet().has(c.id))
  );

  const hasAvailableCollections = createMemo(() => availableCollections().length > 0);

  const isCollectionDisabled = (collectionId: string) => disabledCollectionIdsSet().has(collectionId);

  const handleCollectionSelect = (collectionId: string) => {
    if (!isCollectionDisabled(collectionId)) {
      setSelectedCollectionId(collectionId);
    }
  };

  const handleConfirm = () => {
    const collectionId = selectedCollectionId();
    if (collectionId) {
      props.onConfirm(collectionId, copyAllVariants());
    }
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      props.onCancel();
    }
  };

  return (
    <div class={styles.backdrop} onClick={handleBackdropClick}>
      <div class={styles.modal}>
        <h2 class={styles.title}>Clone Items to Collection</h2>

        <div class={styles.optionGroup}>
          <label class={styles.toggleLabel}>
            <input
              type="checkbox"
              class={styles.checkbox}
              checked={copyAllVariants()}
              onChange={(e) => setCopyAllVariants(e.currentTarget.checked)}
            />
            <span>Copy all language variants</span>
          </label>
          <p class={styles.helpText}>
            {copyAllVariants()
              ? 'All language variants will be cloned to the target collection'
              : 'Only the current language variant will be cloned'}
          </p>
        </div>

        <Show when={!hasAvailableCollections()}>
          <div class={styles.noCollectionsWarning}>
            <p class={styles.warningText}>
              All collections already contain at least one of the selected items.
            </p>
            <p class={styles.warningSubtext}>
              Items cannot be cloned to collections they already belong to.
            </p>
          </div>
        </Show>

        <Show when={hasAvailableCollections()}>
          <div class={styles.collectionList}>
            <For each={props.collections}>
              {(collection) => {
                const disabled = isCollectionDisabled(collection.id);
                return (
                  <label
                    class={`${styles.collectionItem} ${selectedCollectionId() === collection.id ? styles.selected : ''} ${disabled ? styles.disabled : ''}`}
                  >
                    <input
                      type="radio"
                      name="collection"
                      class={styles.radio}
                      checked={selectedCollectionId() === collection.id}
                      disabled={disabled}
                      onChange={() => handleCollectionSelect(collection.id)}
                    />
                    <div class={styles.collectionInfo}>
                      <span class={styles.collectionName}>{collection.name}</span>
                      <span class={styles.collectionCodename}>{collection.codename}</span>
                      <Show when={disabled}>
                        <span class={styles.disabledReason}>Contains selected items</span>
                      </Show>
                    </div>
                  </label>
                );
              }}
            </For>
          </div>
        </Show>

        <div class={styles.actions}>
          <button class={styles.cancelButton} onClick={props.onCancel}>
            Cancel
          </button>
          <button
            class={styles.confirmButton}
            onClick={handleConfirm}
            disabled={!selectedCollectionId()}
          >
            Clone to Collection
          </button>
        </div>
      </div>
    </div>
  );
};
