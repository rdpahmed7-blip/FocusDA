import { createClient } from "@supabase/supabase-js";
import { messages, site } from "../content/site.js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.");
}

// The client removes the email link's values from the address, so read them first.
const linkValues = new URLSearchParams(window.location.hash.slice(1));

export const emailLink = {
  type: linkValues.get("type"),
  failed: linkValues.has("error"),
};

export const supabase = createClient(supabaseUrl, supabaseKey);

/** Full address of a page in this app, for links inside emails. */
export function pageUrl(path) {
  return `${window.location.origin}${path}`;
}

/** Explain a Supabase error; connection problems get the shared message. */
export function authErrorMessage(error) {
  if (error.status === 429) return messages.ui.too_many_attempts;
  return error.name === "AuthRetryableFetchError" ? site.states.error : error.message;
}

/** The same message as an error that `useAction` can handle. */
export const authError = (error) =>
  Object.assign(new Error(authErrorMessage(error)), {
    code: error.status === 429 ? "RATE_LIMITED" : error.code,
  });

/** Send the sign-up email again; return an error message or an empty string. */
export async function sendVerificationLink(email) {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: pageUrl(site.verify.path) },
  });
  return error ? authErrorMessage(error) : "";
}
