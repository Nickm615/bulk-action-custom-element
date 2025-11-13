import { type Component, createSignal, createEffect, Show } from 'solid-js';
import type { CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';
import { setPopupSize, type PopupSizeDimension } from '@kontent-ai/custom-app-sdk';
import { calculateSelectedItemIds } from '../utils/itemSelection';
import {
  fetchItemDetails,
  fetchProjectUsers,
  assignContributorsToItems,
  fetchWorkflowConfig,
  fetchCollections,
  cloneItemsToCollection,
  fetchContentType,
  fetchTaxonomyGroup,
  assignTaxonomyToItems,
} from '../services/managementApi';
import type {
  ItemInfo,
  ActionType,
  UserInfo,
  AssignContributorsProgress,
  AssignContributorsResult,
  ItemValidation,
  WorkflowConfig,
  CollectionInfo,
  CloneProgress,
  CloneResult,
  ContentTypeInfo,
  TaxonomyElement,
  TaxonomyGroupInfo,
  AssignTaxonomyProgress,
  AssignTaxonomyResult,
} from '../utils/types';
import { validateItems, getInvalidItemsCount, areAllItemsValid, allItemsHaveSameType, getCommonTypeId } from '../utils/validation';
import { ActionSelector } from './ActionSelector';
import { ActionButton } from './ActionButton';
import { ItemList } from './ItemList';
import { ProgressBar } from './ProgressBar';
import { ContributorModal } from './ContributorModal';
import { CloneModal } from './CloneModal';
import { TaxonomyModal } from './TaxonomyModal';
import styles from './ItemListing.module.css';

type ItemListingProps = {
  readonly context: CustomAppItemListingContext;
};

export const ItemListing: Component<ItemListingProps> = (props) => {
  const [items, setItems] = createSignal<ReadonlyArray<ItemInfo>>([]);
  const [loading, setLoading] = createSignal(true);
  const [processing, setProcessing] = createSignal(false);
  const [contributorProgress, setContributorProgress] = createSignal<AssignContributorsProgress | null>(null);
  const [selectedAction, setSelectedAction] = createSignal<ActionType>('assignContributors');
  const [users, setUsers] = createSignal<ReadonlyArray<UserInfo>>([]);
  const [usersMap, setUsersMap] = createSignal<ReadonlyMap<string, UserInfo>>(new Map());
  const [showContributorModal, setShowContributorModal] = createSignal(false);
  const [loadingUsers, setLoadingUsers] = createSignal(false);
  const [collections, setCollections] = createSignal<ReadonlyArray<CollectionInfo>>([]);
  const [showCloneModal, setShowCloneModal] = createSignal(false);
  const [loadingCollections, setLoadingCollections] = createSignal(false);
  const [cloneProgress, setCloneProgress] = createSignal<CloneProgress | null>(null);
  const [popupWidth, setPopupWidth] = createSignal(60);
  const [popupHeight, setPopupHeight] = createSignal(70);
  const [isPopupSizeExpanded, setIsPopupSizeExpanded] = createSignal(false);
  const [validations, setValidations] = createSignal<ReadonlyMap<string, ItemValidation>>(new Map());
  const [workflowConfig, setWorkflowConfig] = createSignal<WorkflowConfig | null>(null);
  const [contentType, setContentType] = createSignal<ContentTypeInfo | null>(null);
  const [loadingContentType, setLoadingContentType] = createSignal(false);
  const [taxonomyGroup, setTaxonomyGroup] = createSignal<TaxonomyGroupInfo | null>(null);
  const [loadingTaxonomyGroup, setLoadingTaxonomyGroup] = createSignal(false);
  const [showTaxonomyModal, setShowTaxonomyModal] = createSignal(false);
  const [taxonomyProgress, setTaxonomyProgress] = createSignal<AssignTaxonomyProgress | null>(null);

  const apiKey = import.meta.env.VITE_KONTENT_MANAGEMENT_API_KEY;
  const subscriptionId = import.meta.env.VITE_KONTENT_SUBSCRIPTION_ID;
  const subscriptionApiKey = import.meta.env.VITE_KONTENT_SUBSCRIPTION_API_KEY;

  // Fetch all project users at mount and cache them
  createEffect(() => {
    if (subscriptionId && subscriptionApiKey) {
      setLoadingUsers(true);
      fetchProjectUsers(subscriptionId, props.context.environmentId, subscriptionApiKey)
        .then((fetchedUsers) => {
          setUsers(fetchedUsers);
          // Create a map for quick lookups
          const userMap = new Map(fetchedUsers.map((user) => [user.id, user]));
          setUsersMap(userMap);
        })
        .catch((error) => {
          console.error('Failed to fetch users:', error);
        })
        .finally(() => setLoadingUsers(false));
    }
  });

  // Fetch all collections at mount and cache them
  createEffect(() => {
    if (apiKey) {
      setLoadingCollections(true);
      fetchCollections(props.context.environmentId, apiKey)
        .then(setCollections)
        .catch((error) => {
          console.error('Failed to fetch collections:', error);
        })
        .finally(() => setLoadingCollections(false));
    }
  });

  // Fetch workflow configuration at mount
  createEffect(() => {
    if (apiKey) {
      fetchWorkflowConfig(props.context.environmentId, apiKey)
        .then(setWorkflowConfig)
        .catch((error) => {
          console.error('Failed to fetch workflow config:', error);
        });
    }
  });

  // Load item details whenever the context changes
  createEffect(() => {
    const selectedIds = calculateSelectedItemIds(props.context);

    if (selectedIds.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchItemDetails(props.context.environmentId, apiKey, props.context.languageId, selectedIds)
      .then(setItems)
      .catch((error) => {
        console.error('Failed to fetch item details:', error);
        setItems([]);
      })
      .finally(() => setLoading(false));
  });

  // Validate items whenever items, selected action, or workflow config changes
  createEffect(() => {
    const currentItems = items();
    const action = selectedAction();
    const config = workflowConfig();

    if (currentItems.length === 0 || !config) {
      setValidations(new Map());
      return;
    }

    const newValidations = validateItems(currentItems, action, config);
    setValidations(newValidations);
  });

  // Fetch content type when items change and assignTaxonomy is selected
  createEffect(() => {
    const currentItems = items();
    const action = selectedAction();

    if (action !== 'assignTaxonomy' || currentItems.length === 0) {
      setContentType(null);
      return;
    }

    const typeId = getCommonTypeId(currentItems);
    if (!typeId) {
      setContentType(null);
      return;
    }

    setLoadingContentType(true);
    fetchContentType(props.context.environmentId, apiKey, typeId)
      .then(setContentType)
      .catch((error) => {
        console.error('Failed to fetch content type:', error);
        setContentType(null);
      })
      .finally(() => setLoadingContentType(false));
  });


  const handleAssignContributors = async (contributorIds: ReadonlyArray<string>) => {
    const currentItems = items();
    if (currentItems.length === 0 || processing()) {
      return;
    }

    setShowContributorModal(false);
    setProcessing(true);
    setContributorProgress({
      current: 0,
      total: currentItems.length,
      results: [],
    });

    try {
      await assignContributorsToItems(
        props.context.environmentId,
        apiKey,
        props.context.languageId,
        currentItems,
        contributorIds,
        (current: number, total: number, result: AssignContributorsResult) => {
          setContributorProgress((prev) => ({
            current,
            total,
            results: prev ? [...prev.results, result] : [result],
          }));
        }
      );
    } catch (error) {
      console.error('Assigning contributors failed:', error);
    } finally {
      setProcessing(false);
    }
  };

  const handleClone = async (targetCollectionId: string, copyAllVariants: boolean) => {
    const currentItems = items();
    if (currentItems.length === 0 || processing()) {
      return;
    }

    setShowCloneModal(false);
    setProcessing(true);
    setCloneProgress({
      current: 0,
      total: currentItems.length,
      results: [],
    });

    try {
      await cloneItemsToCollection(
        props.context.environmentId,
        apiKey,
        props.context.languageId,
        currentItems,
        targetCollectionId,
        copyAllVariants,
        (current: number, total: number, result: CloneResult) => {
          setCloneProgress((prev) => ({
            current,
            total,
            results: prev ? [...prev.results, result] : [result],
          }));
        }
      );
    } catch (error) {
      console.error('Cloning items failed:', error);
    } finally {
      setProcessing(false);
    }
  };

  const handleTaxonomyElementSelect = (elementId: string) => {
    const currentContentType = contentType();
    if (!currentContentType) {
      return;
    }

    const element = currentContentType.taxonomyElements.find((e) => e.id === elementId);
    if (!element) {
      return;
    }

    setLoadingTaxonomyGroup(true);
    setTaxonomyGroup(null);

    fetchTaxonomyGroup(props.context.environmentId, apiKey, element.taxonomyGroupId)
      .then(setTaxonomyGroup)
      .catch((error) => {
        console.error('Failed to fetch taxonomy group:', error);
        setTaxonomyGroup(null);
      })
      .finally(() => setLoadingTaxonomyGroup(false));
  };

  const handleAssignTaxonomy = async (termIds: ReadonlyArray<string>, shouldOverride: boolean) => {
    const currentItems = items();
    const currentContentType = contentType();

    if (currentItems.length === 0 || processing() || !currentContentType) {
      return;
    }

    // Get the element codename
    const taxonomyElements = currentContentType.taxonomyElements;
    const elementCodename =
      taxonomyElements.length === 1
        ? taxonomyElements[0].codename
        : taxonomyGroup()
        ? taxonomyElements.find((e) => e.taxonomyGroupId === taxonomyGroup()!.id)?.codename
        : null;

    if (!elementCodename) {
      console.error('Could not determine element codename');
      return;
    }

    setShowTaxonomyModal(false);
    setProcessing(true);
    setTaxonomyProgress({
      current: 0,
      total: currentItems.length,
      results: [],
    });

    try {
      await assignTaxonomyToItems(
        props.context.environmentId,
        apiKey,
        props.context.languageId,
        currentItems,
        elementCodename,
        termIds,
        shouldOverride,
        (current: number, total: number, result: AssignTaxonomyResult) => {
          setTaxonomyProgress((prev) => ({
            current,
            total,
            results: prev ? [...prev.results, result] : [result],
          }));
        }
      );
    } catch (error) {
      console.error('Assigning taxonomy failed:', error);
    } finally {
      setProcessing(false);
    }
  };

  const handleActionButtonClick = () => {
    if (selectedAction() === 'assignContributors') {
      setShowContributorModal(true);
    } else if (selectedAction() === 'clone') {
      setShowCloneModal(true);
    } else if (selectedAction() === 'assignTaxonomy') {
      // Load taxonomy group for the first (or only) element
      const currentContentType = contentType();
      if (currentContentType && currentContentType.taxonomyElements.length > 0) {
        if (currentContentType.taxonomyElements.length === 1) {
          // Auto-load the taxonomy group for the single element
          handleTaxonomyElementSelect(currentContentType.taxonomyElements[0].id);
        }
        setShowTaxonomyModal(true);
      }
    }
  };

  const getActionButtonText = () => {
    if (loading()) {
      return 'Loading...';
    }

    const itemCount = items().length;
    const itemText = itemCount === 1 ? 'Item' : 'Items';

    if (selectedAction() === 'assignContributors') {
      return `Assign Contributors to ${itemCount} ${itemText}`;
    } else if (selectedAction() === 'clone') {
      return `Clone ${itemCount} ${itemText}`;
    } else {
      return `Assign Taxonomy to ${itemCount} ${itemText}`;
    }
  };

  const invalidItemsCount = () => getInvalidItemsCount(validations());
  const allItemsValid = () => areAllItemsValid(validations());

  const disabledCollectionIds = () => {
    const currentItems = items();
    const uniqueCollectionIds = [...new Set(currentItems.map((item) => item.collectionId))];
    return uniqueCollectionIds;
  };

  const hasAvailableCollections = () => {
    const allCollections = collections();
    const disabled = disabledCollectionIds();
    return allCollections.some((c) => !disabled.includes(c.id));
  };

  const currentProgress = () => {
    if (selectedAction() === 'assignContributors') {
      return contributorProgress();
    } else if (selectedAction() === 'clone') {
      return cloneProgress();
    } else {
      return taxonomyProgress();
    }
  };

  const handleDismissProgress = () => {
    if (selectedAction() === 'assignContributors') {
      setContributorProgress(null);
    } else if (selectedAction() === 'clone') {
      setCloneProgress(null);
    } else {
      setTaxonomyProgress(null);
    }
  };

  const hasTaxonomyError = () => {
    const action = selectedAction();
    if (action !== 'assignTaxonomy') {
      return false;
    }

    const currentItems = items();
    if (currentItems.length === 0) {
      return false;
    }

    // Check if all items have the same type
    if (!allItemsHaveSameType(currentItems)) {
      return true;
    }

    // Check if content type has taxonomy elements
    const currentContentType = contentType();
    if (currentContentType && currentContentType.taxonomyElements.length === 0) {
      return true;
    }

    return false;
  };

  const getTaxonomyErrorMessage = () => {
    const currentItems = items();

    if (!allItemsHaveSameType(currentItems)) {
      return 'Items must have the same content type to assign taxonomy';
    }

    const currentContentType = contentType();
    if (currentContentType && currentContentType.taxonomyElements.length === 0) {
      return 'The content type has no taxonomy elements';
    }

    return '';
  };

  const handleSetPopupSize = async () => {
    const width: PopupSizeDimension = { unit: '%', value: popupWidth() };
    const height: PopupSizeDimension = { unit: '%', value: popupHeight() };

    const result = await setPopupSize(width, height);

    if (result.isError) {
      console.error('Failed to set popup size:', result.description);
    }
  };

  return (
    <div class={styles.container}>
      <div class={styles.contentWrapper}>
        <h2 class={styles.title}>Bulk Actions</h2>

        <Show when={!apiKey || !subscriptionId || !subscriptionApiKey}>
          <div class={styles.error}>
            <Show when={!apiKey}>
              <p>⚠️ Management API key is not configured.</p>
              <p>Please set VITE_KONTENT_MANAGEMENT_API_KEY in your .env file.</p>
            </Show>
            <Show when={!subscriptionId}>
              <p>⚠️ Subscription ID is not configured.</p>
              <p>Please set VITE_KONTENT_SUBSCRIPTION_ID in your .env file.</p>
            </Show>
            <Show when={!subscriptionApiKey}>
              <p>⚠️ Subscription API key is not configured.</p>
              <p>Please set VITE_KONTENT_SUBSCRIPTION_API_KEY in your .env file.</p>
            </Show>
          </div>
        </Show>

        <Show when={apiKey && subscriptionId && subscriptionApiKey}>
          <Show when={!loading() && items().length === 0}>
            <p class={styles.noItems}>No items selected. Please select items in the content inventory.</p>
          </Show>

          <Show when={loading() || items().length > 0}>
            <ActionSelector
              value={selectedAction()}
              onChange={setSelectedAction}
              disabled={processing()}
            />

            <ActionButton
              onClick={handleActionButtonClick}
              disabled={
                loading() ||
                processing() ||
                !allItemsValid() ||
                (selectedAction() === 'assignContributors' && loadingUsers()) ||
                (selectedAction() === 'clone' && (loadingCollections() || !hasAvailableCollections())) ||
                (selectedAction() === 'assignTaxonomy' && (loadingContentType() || hasTaxonomyError()))
              }
              text={getActionButtonText()}
              invalidItemsCount={invalidItemsCount()}
            />

            <Show when={selectedAction() === 'clone' && !loadingCollections() && !hasAvailableCollections()}>
              <div class={styles.error}>
                <p>All collections already contain at least one of the selected items.</p>
                <p>Items cannot be cloned to collections they already belong to.</p>
              </div>
            </Show>

            <Show when={selectedAction() === 'assignTaxonomy' && !loadingContentType() && hasTaxonomyError()}>
              <div class={styles.error}>
                <p>{getTaxonomyErrorMessage()}</p>
              </div>
            </Show>

            <Show when={currentProgress()}>
              {(progressData) => <ProgressBar progress={progressData()} onDismiss={handleDismissProgress} />}
            </Show>

            <ItemList items={items()} usersMap={usersMap()} loading={loading()} validations={validations()} />
          </Show>

          <Show when={showContributorModal()}>
            <ContributorModal
              users={users()}
              onConfirm={handleAssignContributors}
              onCancel={() => setShowContributorModal(false)}
            />
          </Show>

          <Show when={showCloneModal()}>
            <CloneModal
              collections={collections()}
              disabledCollectionIds={disabledCollectionIds()}
              onConfirm={handleClone}
              onCancel={() => setShowCloneModal(false)}
            />
          </Show>

          <Show when={showTaxonomyModal()}>
            <TaxonomyModal
              taxonomyElements={contentType()?.taxonomyElements ?? []}
              taxonomyTerms={taxonomyGroup()?.terms ?? null}
              onElementSelect={handleTaxonomyElementSelect}
              onConfirm={handleAssignTaxonomy}
              onCancel={() => setShowTaxonomyModal(false)}
              loading={loadingTaxonomyGroup()}
            />
          </Show>
        </Show>
      </div>

      <div class={styles.popupSizeControls}>
        <div class={styles.popupSizeHeaderRow}>
          <div
            class={styles.popupSizeHeader}
            onClick={() => setIsPopupSizeExpanded(!isPopupSizeExpanded())}
          >
            <span class={`${styles.toggleIcon} ${isPopupSizeExpanded() ? styles.expanded : ''}`}>
              ▶
            </span>
            <h3 class={styles.popupSizeTitle}>Popup Size</h3>
          </div>
          <button class={styles.setSizeButton} onClick={handleSetPopupSize}>
            Set size to {popupWidth()}x{popupHeight()}
          </button>
        </div>

        <Show when={isPopupSizeExpanded()}>
          <div class={styles.popupSizeInputs}>
            <div class={styles.inputGroup}>
              <label class={styles.inputLabel}>Width:</label>
              <input
                type="number"
                class={styles.sizeInput}
                value={popupWidth()}
                onInput={(e) => setPopupWidth(Number(e.currentTarget.value))}
                min="10"
                max="100"
              />
              <span>%</span>
            </div>
            <div class={styles.inputGroup}>
              <label class={styles.inputLabel}>Height:</label>
              <input
                type="number"
                class={styles.sizeInput}
                value={popupHeight()}
                onInput={(e) => setPopupHeight(Number(e.currentTarget.value))}
                min="10"
                max="100"
              />
              <span>%</span>
            </div>
          </div>
        </Show>
      </div>
    </div>
  );
};
