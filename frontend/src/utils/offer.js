import { plansConfig, site } from "../content/site.js";
import { fillText, formatAmount } from "./format.js";

const { price_pkr: FULL_PRICE, billing_period_days: days, launch_offer: launch } =
  plansConfig.plans.premium;
const copy = site.pricing.offer;

/** Words of the launch price, with the numbers from the plan settings. */
export const LAUNCH_OFFER = {
  price: formatAmount(launch.price_pkr, "Rs."),
  period: fillText(copy.period, { days }),
  note: fillText(copy.note, { places: launch.places, price: formatAmount(FULL_PRICE, "Rs.") }),
};
export const LAUNCH_PRICE = launch.price_pkr;
export const LAUNCH_PLACES = launch.places;
