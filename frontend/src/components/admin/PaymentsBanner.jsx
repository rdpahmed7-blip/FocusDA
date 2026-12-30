import { formatWaiting } from "../../utils/format.js";
import { DrawnIcon } from "../ui/DrawnIcon.jsx";
import { Reveal } from "../ui/Reveal.jsx";
import { WaitingIllustration } from "../visuals/Illustrations.jsx";

/** Tells an admin at a glance whether work is waiting; `oldest` is the first request in line. */
export function PaymentsBanner({ count, oldest }) {
  return (
    <section className="admin-banner">
      <div>
        <h2>
          {count === 0
            ? "You are all caught up."
            : `${count} ${count === 1 ? "payment is" : "payments are"} waiting for you.`}
        </h2>
        <p>
          {oldest
            ? `The oldest has waited ${formatWaiting(oldest.created_at)}. Review each one within 24 hours.`
            : "New payment requests will appear here."}
        </p>
      </div>
      {oldest ? (
        <Reveal className="admin-banner-visual">
          <WaitingIllustration />
        </Reveal>
      ) : (
        <DrawnIcon name="check" />
      )}
    </section>
  );
}
