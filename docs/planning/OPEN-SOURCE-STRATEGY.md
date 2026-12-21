# Open-source strategy

Firebase Emulator Guardian is an independent project under the repository's MIT license. Keep Firebase branding descriptive and state that the project is unaffiliated with Google or Firebase.

| Deliverable | Proposed content |
| --- | --- |
| English README | Lead with the problem, current maturity and one verified save-and-restore example. Link the matrix, safety limits, local data handling and troubleshooting. Add CI badges after workflows exist and show genuine results. |
| Brazilian Portuguese guide | Add `docs/pt-BR/QUICKSTART.md` with matched commands, compatibility and recovery notes. Keep English as the canonical technical reference and update both when CLI behavior changes. |
| CONTRIBUTING.md | Setup, test commands, source layout, documentation conventions, review process and guidance for sharing only synthetic reproductions. |
| SECURITY.md | List supported versions once available. Enable GitHub private vulnerability reporting if the owner agrees. Direct users to that private channel when available. Explain response expectations, embargo coordination and redaction. [GitHub guidance](https://github.com/github/docs/blob/main/content/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository.md) |
| CODE_OF_CONDUCT.md | Adopt a maintained Contributor Covenant version with attribution and a real private enforcement contact approved by the owner. [Contributor Covenant](https://github.com/EthicalSource/contributor_covenant) |
| Issue and PR templates | Separate bug reports, compatibility evidence and feature ideas. Request exact OS, filesystem, Node, Firebase CLI, Java, expected and observed outcomes, and minimal synthetic cases. PRs include tests and user-visible behavior changes. |
| CHANGELOG.md and roadmap | Use SemVer for the package and version config/manifest formats separately. Maintain a versioned changelog with recovery or migration notes. Mark breaking changes clearly even before 1.0. Link public issues to roadmap gates. [Semantic Versioning](https://github.com/semver/semver) · [Keep a Changelog](https://github.com/olivierlacan/keep-a-changelog) |

## Maintenance and adoption

Triage incoming reports by reproducibility and risk to stored data. Follow upstream release notes and rerun the relevant integration matrix when qualifying a new Firebase release. Use CI and review for changes to destructive operations or the export adapter. Publish the support matrix with the exact versions and date it was validated. Restrict publishing credentials and adopt provenance when the owner authorizes package publication.

Invite feedback from developers who routinely use official emulators, including teams with Windows workflows. Share an honest reproducible recovery drill and a CI recipe using synthetic data. Ask community moderators before promoting the project and link to upstream discussions only where the workflow answers the original issue. Separate reports of upstream defects from questions about Guardian. Track voluntary feedback, verified working environments and time to a successful restore in usability sessions. Avoid telemetry in the tool and use only genuine public repository activity or opt-in feedback to assess adoption. Keep a path for occasional contributors to reproduce and fix small scoped issues.
