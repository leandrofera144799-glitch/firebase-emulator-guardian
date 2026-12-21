# G2 implementation plan

Start after the owner approves G1. Deliver a small, tested project for the default Firestore database in Native mode. Use the official public CLI and publish compatibility claims only for passing matrix rows.

| Order | Work | Acceptance |
| --- | --- | --- |
| 1. Compatibility spike | In a disposable demo workspace install pinned Node 24, npm firebase-tools 16.0.1 and JDK 25. Verify cache/download access, CLI resolution, argument handling, loopback operation and the actual metadata envelope. Test an export to fresh staging via `--only firestore` and a cold import with a sentinel read. Repeat Windows and macOS, then Node 26. | A recorded native round trip with the known document read from the new process. Refuse version drift and refuse to continue with a failed live export assumption. |
| 2. Bootstrap | Initialize a small MIT TypeScript package with a lockfile, build configuration, `bin` entry, typecheck and test commands. Define CLI error codes, config schema and manifest schema with limits. Add only required dependencies. | A clean build and supported executable resolution on Windows, Linux and macOS. No implementation dependence on Firebase internal endpoints. |
| 3. Filesystem invariants | Add trusted-root validation, coarse lock, exclusive staging, envelope and file inventory checks, flush/rename and interrupted transaction diagnostics. Write the filesystem and process tests along the critical paths. | With two callers, at most one modifies the store. An injected failure never exposes a partial generation or mutates prior copies. |
| 4. Manual CLI | Wire backup, list, verify, restore and doctor. Add dry runs and JSON results. Verify the destination copy and guide the operator through a new Firebase import. | Acceptance scenario in the [MVP scope](MVP-SCOPE.md) passes through the executable. An import candidate cannot overwrite prior working or backup data. |
| 5. Qualification | Run the release matrix and fault drills. Record supported versions and storage limits. Document usage, recovery, data handling and development setup in English with a pt-BR quickstart. | All [test gates](TEST-STRATEGY.md) pass for the claimed scope. Report the outcomes and any unsupported combinations before release consideration. |

Decide during the spike how to validate the Firestore envelope without parsing its binary contents. Record any dependency on the tagged metadata shape in one adapter and add a regression fixture for its version guard. If safe publication or import cannot be demonstrated on a platform, narrow the support claim and document the failure. If a live export cannot be reliably qualified, evaluate a documented offline workflow around trusted completed native exports. Do not work around the gap by binding to private Hub endpoints.

Open questions to resolve with evidence in G2:

- Can the pinned CLI perform the export with an isolated credential-free environment on all three OS families? Which harmless platform variables and cache paths are required?
- How do cancellation, open handles and directory sync behave on each release filesystem? What can a retry safely report after a rename?
- Can fixture metadata and an actual import distinguish empty, failed and unsupported export cases without general internal-format parsing?
- How much space and time does a full copy take with representative synthetic data, and does a following task need automatic space management?

No release workflow, npm publication or production service integration is part of G2's prototype.
