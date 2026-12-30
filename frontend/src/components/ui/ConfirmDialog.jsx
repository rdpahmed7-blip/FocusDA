import { useAction } from "../../hooks/useAction.js";
import { Button } from "./Button.jsx";
import { Dialog } from "./Dialog.jsx";
import { ErrorBanner } from "./ErrorBanner.jsx";

/** W8: question with Cancel and one confirming button; `children` adds fields to fill in. */
export function ConfirmDialog({
  title,
  text,
  confirm,
  tone = "primary",
  disabled = false,
  onConfirm,
  onClose,
  children,
}) {
  const { running, error, run } = useAction();
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run(onConfirm);
        }}
      >
        {text ? <p>{text}</p> : null}
        <ErrorBanner error={error} />
        {children}
        <div className="button-row dialog-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={tone} loading={running} disabled={disabled}>
            {confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
