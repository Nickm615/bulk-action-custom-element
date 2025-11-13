import { type Component } from 'solid-js';
import type { ActionType } from '../utils/types';
import styles from './ActionSelector.module.css';

type ActionSelectorProps = {
  readonly value: ActionType;
  readonly onChange: (action: ActionType) => void;
  readonly disabled: boolean;
};

export const ActionSelector: Component<ActionSelectorProps> = (props) => {
  return (
    <div class={styles.container}>
      <label class={styles.label} for="action-selector">
        Select Action:
      </label>
      <select
        id="action-selector"
        class={styles.select}
        value={props.value}
        onChange={(e) => props.onChange(e.currentTarget.value as ActionType)}
        disabled={props.disabled}
      >
        <option value="assignContributors">Assign Contributors</option>
        <option value="clone">Clone Items</option>
        <option value="assignTaxonomy">Assign Taxonomy</option>
      </select>
    </div>
  );
};
