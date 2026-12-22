# Security reporting

This private preview candidate has no released supported version.
The security boundary is a private canonical workspace with trusted
ancestors and cooperating clients. Real Firestore data can contain secrets.
Keep snapshots, owner tokens, credentials and identifying filesystem paths
out of shared artifacts.

Use GitHub's private vulnerability reporting on the official repository
if the feature appears. If it is unavailable, use an existing private
contact with the repository owner to arrange a secure channel. Keep
security details out of public issues. Send the affected revision, a minimal
synthetic reproduction, platform and impact. Coordinate public disclosure
with the maintainer after review. Enable and confirm the intended private
reporting channel before launch. [Repository security page](https://github.com/leandrofera144799-glitch/firebase-emulator-guardian/security)

For `0.1.0-preview.1` support evidence is limited to the synthetic Linux
reference environment in the [compatibility matrix](docs/g3-r2/COMPATIBILITY-MATRIX.md).
Native and other-platform results need separate qualification.
[Owner actions for private intake](docs/g3-r2/SECURITY-CHANNEL-OWNER-ACTIONS.md)
