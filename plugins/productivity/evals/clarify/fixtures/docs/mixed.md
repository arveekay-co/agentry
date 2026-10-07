---
title: Webhook delivery
owner: platform
review_after: 2027-01-15
---

# Webhook delivery

## Overview

Webhooks are delivered by the dispatcher to the URL that has been
registered for the account; in the event that the receiving endpoint
doesn't respond with a 2xx status within 10 seconds, the delivery is
considered to have failed and it'll be attempted again, up to a total of
8 attempts over approximately 24 hours, after which the webhook is
disabled and the account owner is notified by email.

See the [retry schedule](https://example.com/docs/webhooks#retry-schedule)
and the [signing guide](./signing.md) for the details that aren't
covered here.

## Verify a signature

Each request carries an `X-Tracker-Signature` header; the value is an
HMAC-SHA256 of the raw request body, which must be computed prior to any
JSON parsing, because re-serialized JSON isn't guaranteed to be
byte-identical to what was sent.

```js
// Don't parse the body first; verify the raw bytes.
const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) throw new Error("signature mismatch; don't trust this request");
```

A request that fails verification is rejected with this response:

> 401 signature mismatch; don't retry with the same body

## Limits

| Limit | Value | Notes |
|---|---|---|
| Payload size | 256 KB | Payloads that are larger than this are truncated and the `truncated` field is set to `true`; they aren't rejected. |
| Timeout | 10 seconds | This is measured from the moment at which the connection is opened, not from when the request has been fully sent. |
| Attempts | 8 | The 8 attempts include the first one. |
