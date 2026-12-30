// Why an email did not go, in words for the Admin. Mail server replies name hosts
// and accounts, so they are logged and never stored or shown.
const REASONS = {
  setup: "Email is not set up on this server",
  signIn: "The mail server did not accept the library's email account",
  network: "The mail server could not be reached",
  address: "The mail server did not accept this email address",
  other: "The email could not be sent",
};

export const emailFailureReason = (error) => {
  if (error?.message === REASONS.setup) return REASONS.setup;
  if (error?.code === "EAUTH" || error?.responseCode === 535) return REASONS.signIn;
  if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(error?.code) || [421, 454].includes(error?.responseCode)) {
    return REASONS.network;
  }
  if (error?.code === "EENVELOPE" || [501, 550, 553].includes(error?.responseCode)) return REASONS.address;
  return REASONS.other;
};

// Rows saved by older versions hold the raw reply
export const publicEmailError = (stored) =>
  !stored ? null : Object.values(REASONS).includes(stored) ? stored : REASONS.other;
