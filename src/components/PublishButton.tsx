import { type Component } from 'solid-js';
import styles from './PublishButton.module.css';

type PublishButtonProps = {
  readonly onClick: () => void;
  readonly disabled: boolean;
  readonly itemCount: number;
};

export const PublishButton: Component<PublishButtonProps> = (props) => {
  return (
    <button
      class={styles.button}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      Publish {props.itemCount} {props.itemCount === 1 ? 'Item' : 'Items'}
    </button>
  );
};
