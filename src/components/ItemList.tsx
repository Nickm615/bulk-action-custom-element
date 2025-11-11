import { type Component, For, Show } from 'solid-js';
import type { ItemInfo, UserInfo } from '../utils/types';
import styles from './ItemList.module.css';

type ItemListProps = {
  readonly items: ReadonlyArray<ItemInfo>;
  readonly usersMap: ReadonlyMap<string, UserInfo>;
  readonly loading: boolean;
};

export const ItemList: Component<ItemListProps> = (props) => {
  const getContributorNames = (contributorIds: ReadonlyArray<string>): string => {
    if (contributorIds.length === 0) {
      return 'No contributors';
    }

    const names = contributorIds
      .map((id) => {
        const user = props.usersMap.get(id);
        if (!user) return null;
        const fullName = `${user.firstName} ${user.lastName}`.trim();
        return fullName || user.email;
      })
      .filter((name): name is string => name !== null);

    return names.length > 0 ? names.join(', ') : 'Unknown contributors';
  };

  return (
    <div class={styles.container}>
      <Show
        when={!props.loading}
        fallback={
          <div class={styles.loadingContainer}>
            <p class={styles.loadingText}>Loading item details...</p>
          </div>
        }
      >
        <h3 class={styles.title}>Selected Items ({props.items.length})</h3>
        <ul class={styles.list}>
          <For each={props.items}>
            {(item) => (
              <li class={styles.item}>
                <div class={styles.itemInfo}>
                  <span class={styles.itemName}>{item.name}</span>
                  <span class={styles.itemId}>{item.id}</span>
                </div>
                <Show when={item.contributorIds.length > 0}>
                  <div class={styles.contributors}>
                    <span class={styles.contributorsLabel}>Contributors: </span>
                    <span class={styles.contributorsList}>{getContributorNames(item.contributorIds)}</span>
                  </div>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
};
