import { type Component, Show } from 'solid-js';
import styles from './ActionButton.module.css';

type ActionButtonProps = {
  readonly onClick: () => void;
  readonly disabled: boolean;
  readonly text: string;
  readonly invalidItemsCount: number;
};

export const ActionButton: Component<ActionButtonProps> = (props) => {
  return (
    <div class={styles.container}>
      <button
        class={styles.button}
        onClick={props.onClick}
        disabled={props.disabled}
      >
        {props.text}
      </button>
      <Show when={props.invalidItemsCount > 0}>
        <div class={styles.validationMessage}>
          ⚠️ {props.invalidItemsCount} {props.invalidItemsCount === 1 ? 'item' : 'items'} failed validation for this action
        </div>
      </Show>
    </div>
  );
};
