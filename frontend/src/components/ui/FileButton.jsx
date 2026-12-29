import { useRef } from "react";
import { Button } from "./Button.jsx";

/** Button that opens the file picker for one CSV or Excel file. */
export function FileButton({ label, onFile, ...button }) {
  const ref = useRef(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept=".csv,.xlsx"
        hidden
        aria-label={label}
        onChange={(event) => {
          const [file] = event.target.files;
          // Clearing the value lets the same file be chosen again after a correction.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <Button {...button} onClick={() => ref.current.click()}>
        {label}
      </Button>
    </>
  );
}
