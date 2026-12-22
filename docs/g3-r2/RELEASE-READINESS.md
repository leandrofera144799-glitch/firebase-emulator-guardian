# Distribution readiness · 0.1.0-preview.1

The private candidate is packaged for offline audit and local Windows
qualification. Verified local evidence covers Linux synthetic operations
on the exact candidate. [Compatibility](COMPATIBILITY-MATRIX.md)
[Windows handoff](WINDOWS-HANDOFF.md) · [Changelog](../../CHANGELOG.md)

| Gate | State |
| --- | --- |
| Package, lock, CLI version, producer manifest, clean install | PASS Linux |
| Recursive documentation link closure | PASS on the exact tarball |
| Contribution and maintenance materials | Ready for owner review |
| Private security channel and triage workflow | BLOCKED pending owner confirmation |
| Substitute historical coverage | Technical sufficiency accepted by account E for the Linux synthetic scope; owner ratification pending |
| Exact native Windows qualification and roadmap gate | NOT_RUN, separate authorization |
| Publication and support scope decision | Pending owner authorization |

For an authorized future npm release, the owner first confirms the npm
name or scope, control of trusted publishing access, the version and the
initial prerelease tag and scope. Prepare a separately reviewed metadata
revision that removes `private: true` only once approval exists. Set any
required npm access metadata for the chosen namespace. Rebuild, inspect
the final packlist, compare digest, run offline install and qualify the
exact publishable tarball. Have an independent reviewer confirm the
identity and scope. This handoff contains no release command.
