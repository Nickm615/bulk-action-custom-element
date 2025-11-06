import { type Component, Show } from 'solid-js';
import type { PublishProgress } from '../utils/types';
import styles from './ProgressBar.module.css';

type ProgressBarProps = {
  readonly progress: PublishProgress;
};

export const ProgressBar: Component<ProgressBarProps> = (props) => {
  const percentage = () => (props.progress.current / props.progress.total) * 100;

  const successCount = () => props.progress.results.filter(r => r.success).length;
  const failureCount = () => props.progress.results.filter(r => !r.success).length;
  const failures = () => props.progress.results.filter(r => !r.success);

  return (
    <div class={styles.container}>
      <div class={styles.stats}>
        <span class={styles.progress}>
          Progress: {props.progress.current} / {props.progress.total}
        </span>
        <span class={styles.percentage}>
          {percentage().toFixed(0)}%
        </span>
      </div>

      <div class={styles.barContainer}>
        <div
          class={styles.bar}
          style={{ width: `${percentage()}%` }}
        />
      </div>

      <Show when={props.progress.current > 0}>
        <div class={styles.summary}>
          <span class={styles.success}>✓ Success: {successCount()}</span>
          <span class={styles.failure}>✗ Failed: {failureCount()}</span>
        </div>
      </Show>

      <Show when={failures().length > 0}>
        <div class={styles.errors}>
          <h4 class={styles.errorsTitle}>Failed Items:</h4>
          <ul class={styles.errorsList}>
            {failures().map((result) => (
              <li class={styles.errorItem}>
                <strong>{result.itemName}</strong>: {result.error}
              </li>
            ))}
          </ul>
        </div>
      </Show>
    </div>
  );
};
