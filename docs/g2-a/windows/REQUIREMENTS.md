# Derived requirements for subsequent stages

These are proposed acceptance requirements, not implemented features or authorization to start G2-B. They follow the existing [G2 implementation plan](../../planning/IMPLEMENTATION-G2.md): bootstrap/schema and error contracts (B), filesystem/process invariants (C), and manual CLI commands (D).

| Stage | Requirement | Evidence / acceptance criterion |
|---|---|---|
| G2-B | Fail-closed contract and schema | Define distinct errors for absent directory contents, missing/invalid JSON, missing/truncated/corrupt binary metadata, and unsupported declared versions. Never accept silent empty startup as restore success. |
| G2-B | Explicit empty-snapshot semantics | Valid empty export is distinct from missing metadata or missing data: only a structurally valid, verified empty snapshot may restore as empty. |
| G2-B | Version/capability gate and bootstrap | Record exact CLI, emulator, Node, Java runtime and format; reject unknown version by default. Pin and validate explicit Node/CLI/JDK/JAR, preserve global installation; do not attribute success solely to libuv without controlled tests. |
| G2-C | Transactional publication and preflight | Treat nonzero exit, assertion, signal, timeout or partial files as failed even after a success line; stage output privately, validate schema, confined relative paths, required files and full hash set, then promote complete snapshots without overwriting verified generations. Exercise interrupted-during-export separately before claiming durability. |
| G2-C | Path handling | Test spaces/non-ASCII and normalization; either work end-to-end or reject clearly before launching; optionally use verified ASCII staging without changing source. No silent substitution. |
| G2-C | Process lifecycle safety | Track process identity and tree, forward interrupts, await child termination and verify ports. Avoid termination of unrelated processes; explicitly test pipeline/redirection versus direct control without assuming cause. Document bounded escalation and retain exit codes. |
| G2-D | Recovery verification | Cold-start on explicit verified generation, verify two expected document values, check expected absences in empty restore, independently verify after interruption. Never use same-process reads as proof of cold restore. |
| G2-D | Regression evidence and matrix | Preserve per-scenario logs, timestamps, exit status, query codes/values, process/port checks, immutable baseline manifests (including empty snapshots), and run IDs; exclude stale logs. Test Linux/macOS, actual filesystem types, separate versions and during-export failure in their own lanes. |
| G2-D | Security / dependency review | Record audit results and narrow firewall changes; no automatic updates, broad rules or global tool changes. Reassess moderate issues before release. |

All gates require explicit authorization; this consolidation does not change the Guardian implementation.
