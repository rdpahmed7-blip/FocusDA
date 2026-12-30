import { useAction } from "../../hooks/useAction.js";
import { Button } from "./Button.jsx";
import { Dialog } from "./Dialog.jsx";
import { ErrorBanner } from "./ErrorBanner.jsx";

/**
 * W8: question with a safe and a confirming button, whose words come from `messages.dialogs`;
 * `children` adds fields to fill in and `busy` shows a wait. Esc and the close button call `onClose`.
 */
export function ConfirmDialog({
  copy,
  tone = "primary",
  disabled = false,
  onConfirm,
  onClose,
  onCancel = onClose,
  busy,
  children,
}) {
  const { running, error, run } = useAction();
  return (
    <Dialog title={copy.title} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // A dialog drawn inside a page's form must not send that form too.
          event.stopPropagation();
          run(onConfirm);
        }}
      >
        {copy.text ? <p>{copy.text}</p> : null}
        <ErrorBanner error={error} />
        {children}
        {running ? busy : null}
        <div className="button-row dialog-actions">
          <Button variant="secondary" onClick={onCancel}>
            {copy.cancel}
          </Button>
          <Button type="submit" variant={tone} loading={running} disabled={disabled}>
            {copy.confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
