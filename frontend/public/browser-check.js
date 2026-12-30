/* Runs before the app and without modern syntax, so that old browsers can still show the message. */
if (!window.HTMLDialogElement) {
  document.getElementById("root").innerHTML =
    '<main class="message-page"><h1>Please update your browser to use FocusDA.</h1></main>';
}
