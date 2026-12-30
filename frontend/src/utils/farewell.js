import farewells from "../../../shared/content/farewells.json";
import { firstName } from "./format.js";

const STORAGE_KEY = "focusda-farewell";

/** Greeting and quote for leaving; `admin` leads back to the admin log in; every quote is shown once before the first one returns. */
export function nextFarewell({ name = "", admin = false } = {}) {
  const { greetings, quotes } = farewells;
  const stored = localStorage.getItem(STORAGE_KEY);
  const last = stored === null ? Math.floor(Math.random() * quotes.length) : Number(stored) || 0;
  const position = last + 1;
  localStorage.setItem(STORAGE_KEY, String(position));
  return {
    admin,
    name: firstName(name),
    greeting: greetings[position % greetings.length],
    quote: quotes[position % quotes.length],
  };
}
