import { type Component, For } from 'solid-js';
import type { ItemInfo } from '../utils/types';
import styles from './ItemList.module.css';

type ItemListProps = {
  readonly items: ReadonlyArray<ItemInfo>;
};

export const ItemList: Component<ItemListProps> = (props) => {
  return (
    <div class={styles.container}>
      <h3 class={styles.title}>Selected Items ({props.items.length})</h3>
      <ul class={styles.list}>
        <For each={props.items}>
          {(item) => (
            <li class={styles.item}>
              <span class={styles.itemName}>{item.name}</span>
              <span class={styles.itemId}>{item.id}</span>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
};
