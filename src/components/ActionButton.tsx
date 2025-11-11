import { type Component } from 'solid-js';
import styles from './ActionButton.module.css';

type ActionButtonProps = {
  readonly onClick: () => void;
  readonly disabled: boolean;
  readonly text: string;
};

export const ActionButton: Component<ActionButtonProps> = (props) => {
  return (
    <button
      class={styles.button}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      {props.text}
    </button>
  );
};
