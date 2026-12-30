import { messages, site } from "../../content/site.js";
import { Banner } from "./Banner.jsx";
import { Button } from "./Button.jsx";
import { FileButton } from "./FileButton.jsx";

/** Problem of an upload: a refused file can be replaced, a lost connection can be tried again. */
export function FileError({ error, disabled, onFile, onRetry }) {
  if (!error) return null;
  const isRefused = error.code in messages.file_errors;
  return (
    <Banner
      tone="error"
      fix={
        <>
          {error.fix ? <p>{error.fix}</p> : null}
          {isRefused ? (
            <FileButton
              label="Choose another file"
              variant="secondary"
              disabled={disabled}
              onFile={onFile}
            />
          ) : (
            <Button variant="secondary" disabled={disabled} onClick={onRetry}>
              {error.retryLabel ?? site.states.retry}
            </Button>
          )}
        </>
      }
    >
      {error.message}
    </Banner>
  );
}
