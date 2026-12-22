# Owner actions for private security reporting

**External gate BLOCKED pending owner confirmation.**

1. In repository settings, review Security and Analysis and confirm private
   vulnerability reporting can be enabled for the repository. Confirm who
   can view, acknowledge and triage reports and designate a backup maintainer.
2. After owner approval, enable the feature if it is available. Verify a
   non-maintainer view can find **Report a vulnerability** in the repository
   Security tab. Verify notification delivery and repository access privately.
   A harmless coordinated test should contain synthetic data only.
3. Record the date, repository and confirmation of the workflow without
   exposing private contact information in public evidence. Confirm a
   separate private intake for Code of Conduct concerns. If either option is
   unavailable, record BLOCKED and coordinate a real private contact before
   opening support intake. Avoid putting sensitive details in GitHub issues.
4. Confirm a maintainer can reproduce and classify a synthetic issue on the
   exact preview tarball. Review redactable diagnostics, escalation and
   disclosure before publishing. [Security policy](../../SECURITY.md)

[GitHub private vulnerability reporting documentation](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository)

## Confirmation checklist for the owner

Record status, date and responsible role for each item in a private
operational record. Share only the status and an approved channel reference
in a release decision.

- [ ] A contributor can reach the private vulnerability-reporting entry.
- [ ] Conduct has its own confirmed private intake and conflict fallback.
- [ ] An authorized operations contact and backup maintainer can receive reports.
- [ ] Triage coverage, acknowledgement and escalation are agreed.
- [ ] A harmless synthetic example, such as a missing fixture manifest in a
      disposable store, reaches the intended triager and is reproduced.
- [ ] Respond privately with the case ID, scope and next check. Access is
      restricted. Preserve original evidence in the approved location,
      redact paths and tokens in shared summaries and coordinate disclosure.

These remain external dependencies until the owner confirms them.
