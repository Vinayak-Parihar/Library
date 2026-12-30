import assert from "node:assert/strict";
import net from "node:net";
import { test } from "node:test";
import ErrorHandler, { GENERIC_ERROR, toSafeError } from "../middlewares/errorMiddleware.js";
import { emailFailureReason, publicEmailError } from "../utils/emailFailure.js";
import { parseRecommendations, withAvailability } from "../utils/recommendations.js";
import { isPortInUse } from "../utils/portCheck.js";

const failure = (props) => Object.assign(new Error(props.message || "boom"), props);

test("messages written for users are kept", () => {
  assert.deepEqual(toSafeError(new ErrorHandler("Book not found", 404)), { status: 404, message: "Book not found", log: false });
});

test("technical text never reaches the browser", () => {
  const secrets = [
    failure({ message: "connect ECONNREFUSED 127.0.0.1:3306" }),
    failure({ message: "Invalid API Key gsk_abc123", status: 401 }),
    failure({ message: "Must supply api_key", http_code: 500 }),
    failure({ name: "SequelizeDatabaseError", message: "Unknown column 'users.secret' in 'field list'" }),
    failure({ name: "SequelizeAccessDeniedError", message: "Access denied for user 'root'@'localhost'" }),
    failure({ name: "TypeError", message: "Cannot read properties of undefined (reading 'id')" }),
  ];
  for (const error of secrets) {
    const { message, status, log } = toSafeError(error);
    assert.ok(!message.includes(error.message), message);
    assert.ok(status >= 400 && status < 600);
    assert.ok(log, "the details must still be logged");
  }
  assert.equal(toSafeError(secrets[0]).message, GENERIC_ERROR);
});

test("database, request and token errors get a clear status and message", () => {
  assert.equal(toSafeError(failure({ name: "SequelizeConnectionError" })).status, 503);
  assert.equal(toSafeError(failure({ type: "entity.parse.failed", status: 400 })).status, 400);
  assert.equal(toSafeError(failure({ type: "entity.too.large", status: 413 })).status, 413);
  assert.equal(toSafeError(failure({ name: "TokenExpiredError" })).status, 401);
  assert.match(toSafeError(failure({ message: "Unexpected end of form" })).message, /upload was interrupted/);
  const duplicate = failure({ name: "SequelizeUniqueConstraintError", errors: [{ path: "users_library_no_unique" }] });
  assert.match(toSafeError(duplicate).message, /library number is already in use/);
  const unknownIndex = failure({ name: "SequelizeUniqueConstraintError", errors: [{ path: "idx_secret_7" }] });
  assert.equal(toSafeError(unknownIndex).message, "That already exists.");
  const invalid = failure({
    name: "SequelizeValidationError",
    errors: [{ type: "notNull Violation", path: "title", message: "Book.title cannot be null" }],
  });
  assert.equal(toSafeError(invalid).message, "title is required");
});

test("mail server replies are turned into plain reasons", () => {
  const rejected = failure({ code: "EAUTH", message: "535-5.7.8 Username and Password not accepted smtp.gmail.com" });
  assert.equal(emailFailureReason(rejected), "The mail server did not accept the library's email account");
  assert.equal(emailFailureReason(failure({ code: "ETIMEDOUT" })), "The mail server could not be reached");
  assert.equal(emailFailureReason(failure({ responseCode: 550 })), "The mail server did not accept this email address");
  assert.equal(publicEmailError("535 smtp.gmail.com said no"), "The email could not be sent");
  assert.equal(publicEmailError(emailFailureReason(rejected)), emailFailureReason(rejected));
  assert.equal(publicEmailError(null), null);
});

test("the AI reply is read safely and availability comes from the catalog", () => {
  assert.equal(parseRecommendations("Sorry, I cannot help."), null);
  assert.equal(parseRecommendations("[not json]"), null);
  const list = parseRecommendations('Here you go:\n```json\n[{"title":"Clean Code!","match":"120"},{"title":"Dune","available":true}]\n```');
  const [clean, dune] = withAvailability(list, [{ title: "clean code", quantity: 2 }]);
  assert.deepEqual([clean.inLibrary, clean.available, clean.match], [true, true, 99]);
  assert.deepEqual([dune.inLibrary, dune.available], [false, false]); // the model's "true" is ignored
  assert.equal(withAvailability([{ title: "Dune" }], [{ title: "Dune", quantity: 0 }])[0].available, false);
});

test("a port held on the IPv4 address alone is noticed", async () => {
  const holder = net.createServer();
  await new Promise((resolve) => holder.listen(0, "127.0.0.1", resolve));
  const { port } = holder.address();
  assert.equal(await isPortInUse(port, "win32"), true);
  await new Promise((resolve) => holder.close(resolve));
  assert.equal(await isPortInUse(port, "win32"), false);
});
