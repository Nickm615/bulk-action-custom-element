import { type Component, For, createSignal, createMemo, Show } from 'solid-js';
import type { TaxonomyElement, TaxonomyTerm } from '../utils/types';
import styles from './TaxonomyModal.module.css';

type TaxonomyModalProps = {
  readonly taxonomyElements: ReadonlyArray<TaxonomyElement>;
  readonly taxonomyTerms: ReadonlyArray<TaxonomyTerm> | null;
  readonly onElementSelect: (elementId: string) => void;
  readonly onConfirm: (termIds: ReadonlyArray<string>, shouldOverride: boolean) => void;
  readonly onCancel: () => void;
  readonly loading: boolean;
};

type TermItemProps = {
  readonly term: TaxonomyTerm;
  readonly level: number;
  readonly selectedIds: ReadonlyArray<string>;
  readonly onToggle: (termId: string, checked: boolean) => void;
};

/**
 * Recursively renders a taxonomy term and its children with proper indentation
 */
const TermItem: Component<TermItemProps> = (props) => {
  const isSelected = () => props.selectedIds.includes(props.term.id);

  return (
    <>
      <label class={styles.termItem} style={{ 'padding-left': `${props.level * 20}px` }}>
        <input
          type="checkbox"
          class={styles.checkbox}
          checked={isSelected()}
          onChange={(e) => props.onToggle(props.term.id, e.currentTarget.checked)}
        />
        <span class={styles.termName}>{props.term.name}</span>
      </label>
      <Show when={props.term.terms.length > 0}>
        <For each={props.term.terms}>
          {(childTerm) => (
            <TermItem
              term={childTerm}
              level={props.level + 1}
              selectedIds={props.selectedIds}
              onToggle={props.onToggle}
            />
          )}
        </For>
      </Show>
    </>
  );
};

export const TaxonomyModal: Component<TaxonomyModalProps> = (props) => {
  const [selectedElementId, setSelectedElementId] = createSignal<string | null>(
    props.taxonomyElements.length === 1 ? props.taxonomyElements[0].id : null
  );
  const [selectedTermIds, setSelectedTermIds] = createSignal<ReadonlyArray<string>>([]);
  const [shouldOverride, setShouldOverride] = createSignal(true);

  const showElementSelector = () => props.taxonomyElements.length > 1;

  const canShowTerms = createMemo(() => {
    if (showElementSelector()) {
      return selectedElementId() !== null && props.taxonomyTerms !== null;
    }
    return props.taxonomyTerms !== null;
  });

  const handleElementChange = (elementId: string) => {
    setSelectedElementId(elementId);
    setSelectedTermIds([]); // Reset selected terms when element changes
    props.onElementSelect(elementId);
  };

  const handleTermToggle = (termId: string, checked: boolean) => {
    setSelectedTermIds((prev) =>
      checked ? [...prev, termId] : prev.filter((id) => id !== termId)
    );
  };

  const handleConfirm = () => {
    props.onConfirm(selectedTermIds(), shouldOverride());
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      props.onCancel();
    }
  };

  return (
    <div class={styles.backdrop} onClick={handleBackdropClick}>
      <div class={styles.modal}>
        <h2 class={styles.title}>Assign Taxonomy Terms</h2>

        <Show when={showElementSelector()}>
          <div class={styles.elementSelector}>
            <label class={styles.selectorLabel}>Select Taxonomy Element:</label>
            <select
              class={styles.select}
              value={selectedElementId() ?? ''}
              onChange={(e) => handleElementChange(e.currentTarget.value)}
            >
              <option value="" disabled>
                -- Select a taxonomy element --
              </option>
              <For each={props.taxonomyElements}>
                {(element) => (
                  <option value={element.id}>{element.name}</option>
                )}
              </For>
            </select>
          </div>
        </Show>

        <Show when={props.loading}>
          <div class={styles.loadingMessage}>Loading taxonomy terms...</div>
        </Show>

        <Show when={!props.loading && canShowTerms()}>
          <div class={styles.optionGroup}>
            <label class={styles.toggleLabel}>
              <input
                type="checkbox"
                class={styles.checkbox}
                checked={shouldOverride()}
                onChange={(e) => setShouldOverride(e.currentTarget.checked)}
              />
              <span>Override existing values</span>
            </label>
            <p class={styles.helpText}>
              {shouldOverride()
                ? 'Selected terms will replace any existing values in the items'
                : 'Selected terms will be added to existing values in the items'}
            </p>
          </div>

          <div class={styles.termsContainer}>
            <p class={styles.termsLabel}>Select Terms:</p>
            <div class={styles.termsList}>
              <For each={props.taxonomyTerms ?? []}>
                {(term) => (
                  <TermItem
                    term={term}
                    level={0}
                    selectedIds={selectedTermIds()}
                    onToggle={handleTermToggle}
                  />
                )}
              </For>
            </div>
          </div>
        </Show>

        <div class={styles.actions}>
          <button class={styles.cancelButton} onClick={props.onCancel}>
            Cancel
          </button>
          <button
            class={styles.confirmButton}
            onClick={handleConfirm}
            disabled={selectedTermIds().length === 0 || props.loading}
          >
            Assign {selectedTermIds().length} {selectedTermIds().length === 1 ? 'Term' : 'Terms'}
          </button>
        </div>
      </div>
    </div>
  );
};
