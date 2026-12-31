import { LAUNCH_OFFER } from "../../utils/offer.js";

/** Price of a plan; `offered` crosses it out and shows the launch price. */
export function PlanPrice({ price, period, offered }) {
  if (!offered) {
    return (
      <>
        {price} {period ? <span>{period}</span> : null}
      </>
    );
  }
  return (
    <>
      <s>
        <span className="sr-only">Regular price: </span>
        {price}
      </s>{" "}
      <strong>
        <span className="sr-only">Now: </span>
        {LAUNCH_OFFER.price}
      </strong>{" "}
      <span>{LAUNCH_OFFER.period}</span>
    </>
  );
}
