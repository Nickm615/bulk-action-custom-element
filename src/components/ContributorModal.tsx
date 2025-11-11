import { type Component, For, createSignal } from 'solid-js';
import type { UserInfo } from '../utils/types';
import styles from './ContributorModal.module.css';

type ContributorModalProps = {
  readonly users: ReadonlyArray<UserInfo>;
  readonly onConfirm: (selectedUserIds: ReadonlyArray<string>) => void;
  readonly onCancel: () => void;
};

export const ContributorModal: Component<ContributorModalProps> = (props) => {
  const [selectedIds, setSelectedIds] = createSignal<ReadonlyArray<string>>([]);

  const handleCheckboxChange = (userId: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, userId] : prev.filter((id) => id !== userId)
    );
  };

  const handleConfirm = () => {
    props.onConfirm(selectedIds());
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      props.onCancel();
    }
  };

  return (
    <div class={styles.backdrop} onClick={handleBackdropClick}>
      <div class={styles.modal}>
        <h2 class={styles.title}>Select Contributors</h2>
        <div class={styles.userList}>
          <For each={props.users}>
            {(user) => (
              <label class={styles.userItem}>
                <input
                  type="checkbox"
                  class={styles.checkbox}
                  onChange={(e) => handleCheckboxChange(user.id, e.currentTarget.checked)}
                />
                <div class={styles.userInfo}>
                  <span class={styles.userName}>
                    {user.firstName} {user.lastName}
                  </span>
                  <span class={styles.userEmail}>{user.email}</span>
                </div>
              </label>
            )}
          </For>
        </div>
        <div class={styles.actions}>
          <button class={styles.cancelButton} onClick={props.onCancel}>
            Cancel
          </button>
          <button
            class={styles.confirmButton}
            onClick={handleConfirm}
            disabled={selectedIds().length === 0}
          >
            Assign {selectedIds().length} {selectedIds().length === 1 ? 'Contributor' : 'Contributors'}
          </button>
        </div>
      </div>
    </div>
  );
};
