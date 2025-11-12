import { type Component } from 'solid-js';
import type { CustomAppContext } from '@kontent-ai/custom-app-sdk';
import styles from './UnsupportedPage.module.css';

type UnsupportedPageProps = {
  readonly context: CustomAppContext;
};

export const UnsupportedPage: Component<UnsupportedPageProps> = (props) => {
  return (
    <div class={styles.container}>
      <div class={styles.content}>
        <h2 class={styles.title}>Page Not Supported</h2>
        <p class={styles.message}>
          This custom app only works on the <strong>Item Listing</strong> page (Content Inventory).
        </p>
        <p class={styles.currentPage}>
          Current page: <code class={styles.pageCode}>{props.context.currentPage}</code>
        </p>
        <p class={styles.instruction}>
          Please navigate to the Content Inventory to use the bulk actions functionality.
        </p>
      </div>
    </div>
  );
};
