# npm namespace observation

At preparation time, unauthenticated HTTPS GETs to the public npm
registry package endpoint and exact version endpoint both returned
HTTP 404 with not-found responses for `firebase-emulator-guardian`
and `0.1.0-preview.1`. The check used curl with local configuration
disabled and an empty Authorization header.

| Question | Observation |
| --- | --- |
| Name apparently available in public registry | Yes, HTTP 404 |
| Existing public name observed | None |
| Existing public version observed | None, version endpoint HTTP 404 |
| Actual namespace control | Unverified |
| Publish permission and authorization | Unverified on npm. Owner authorized preparation only |

The observation is time-bound. Public absence cannot prove that a name
can be registered, transferred or used by a particular publisher.
Before release the owner must confirm ownership/permission and repeat
the public check. Escalate any conflict before changing names or scope.
