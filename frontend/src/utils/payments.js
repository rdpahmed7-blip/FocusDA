export const PAYMENT_STATUS = { pending: "Pending", approved: "Approved", rejected: "Rejected" };

const FLAGS = { duplicate_transaction_id: "Duplicate ID", amount_mismatch: "Amount mismatch" };

/** Names of the checks that a request did not pass. */
export function paymentFlags(payment) {
  return Object.entries(FLAGS)
    .filter(([flag]) => payment[flag])
    .map(([, label]) => label);
}

const isToday = (value) => new Date(value).toDateString() === new Date().toDateString();

/** Requests waiting now, and those decided today. */
export function paymentCounts(payments) {
  const decidedToday = (status) =>
    payments.filter((row) => row.status === status && isToday(row.reviewed_at)).length;
  return {
    pending: payments.filter(({ status }) => status === "pending").length,
    approved: decidedToday("approved"),
    rejected: decidedToday("rejected"),
  };
}

/** Rows of one tab that contain the searched text; the longest-waiting request comes first. */
export function paymentRows(payments, status, search) {
  const wanted = search.trim().toLowerCase();
  const rows = payments.filter(
    (row) =>
      row.status === status &&
      [row.email, row.name, row.transaction_id].some((text) =>
        (text ?? "").toLowerCase().includes(wanted)
      )
  );
  if (status !== "pending") return rows;
  return rows.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}
