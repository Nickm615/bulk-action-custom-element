import { type Component, createSignal, createEffect, Show } from 'solid-js';
import type { CustomAppItemListingContext } from '@kontent-ai/custom-app-sdk';
import { setPopupSize, type PopupSizeDimension } from '@kontent-ai/custom-app-sdk';
import { calculateSelectedItemIds } from '../utils/itemSelection';
import {
  fetchItemDetails,
  publishItems,
  fetchProjectUsers,
  assignContributorsToItems,
  fetchWorkflowConfig,
} from '../services/managementApi';
import type {
  ItemInfo,
  PublishProgress,
  PublishResult,
  ActionType,
  UserInfo,
  AssignContributorsProgress,
  AssignContributorsResult,
  ItemValidation,
  WorkflowConfig,
} from '../utils/types';
import { validateItems, getInvalidItemsCount, areAllItemsValid } from '../utils/validation';
import { ActionSelector } from './ActionSelector';
import { ActionButton } from './ActionButton';
import { ItemList } from './ItemList';
import { ProgressBar } from './ProgressBar';
import { ContributorModal } from './ContributorModal';
import styles from './ItemListing.module.css';

type ItemListingProps = {
  readonly context: CustomAppItemListingContext;
};

export const ItemListing: Component<ItemListingProps> = (props) => {
  const [items, setItems] = createSignal<ReadonlyArray<ItemInfo>>([]);
  const [loading, setLoading] = createSignal(true);
  const [processing, setProcessing] = createSignal(false);
  const [publishProgress, setPublishProgress] = createSignal<PublishProgress | null>(null);
  const [contributorProgress, setContributorProgress] = createSignal<AssignContributorsProgress | null>(null);
  const [selectedAction, setSelectedAction] = createSignal<ActionType>('publish');
  const [users, setUsers] = createSignal<ReadonlyArray<UserInfo>>([]);
  const [usersMap, setUsersMap] = createSignal<ReadonlyMap<string, UserInfo>>(new Map());
  const [showContributorModal, setShowContributorModal] = createSignal(false);
  const [loadingUsers, setLoadingUsers] = createSignal(false);
  const [popupWidth, setPopupWidth] = createSignal(60);
  const [popupHeight, setPopupHeight] = createSignal(70);
  const [isPopupSizeExpanded, setIsPopupSizeExpanded] = createSignal(false);
  const [validations, setValidations] = createSignal<ReadonlyMap<string, ItemValidation>>(new Map());
  const [workflowConfig, setWorkflowConfig] = createSignal<WorkflowConfig | null>(null);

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


  const handlePublish = async () => {
    const currentItems = items();
    if (currentItems.length === 0 || processing()) {
      return;
    }

    setProcessing(true);
    setPublishProgress({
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
          setPublishProgress((prev) => ({
            current,
            total,
            results: prev ? [...prev.results, result] : [result],
          }));
        }
      );
    } catch (error) {
      console.error('Publishing failed:', error);
    } finally {
      setProcessing(false);
    }
  };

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

  const handleActionButtonClick = () => {
    if (selectedAction() === 'publish') {
      handlePublish();
    } else if (selectedAction() === 'assignContributors') {
      setShowContributorModal(true);
    }
  };

  const getActionButtonText = () => {
    if (loading()) {
      return 'Loading...';
    }

    const itemCount = items().length;
    const itemText = itemCount === 1 ? 'Item' : 'Items';

    if (selectedAction() === 'publish') {
      return `Publish ${itemCount} ${itemText}`;
    } else {
      return `Assign Contributors to ${itemCount} ${itemText}`;
    }
  };

  const invalidItemsCount = () => getInvalidItemsCount(validations());
  const allItemsValid = () => areAllItemsValid(validations());

  const currentProgress = () => {
    if (selectedAction() === 'publish') {
      return publishProgress();
    } else {
      return contributorProgress();
    }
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
              disabled={loading() || processing() || !allItemsValid() || (selectedAction() === 'assignContributors' && loadingUsers())}
              text={getActionButtonText()}
              invalidItemsCount={invalidItemsCount()}
            />

            <Show when={currentProgress()}>
              {(progressData) => <ProgressBar progress={progressData()} />}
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
