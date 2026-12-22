# Requirements and gaps

The [original roadmap](../planning/ROADMAP.md) defines G3 as readiness for a
public preview, with English and Brazilian Portuguese guidance, synthetic
examples, contributor feedback and a same-version release matrix. The
[open-source plan](../planning/OPEN-SOURCE-STRATEGY.md) supplies the documentation
and disclosure goals. This owner-authorized G3 prioritizes local recovery
safety and reproducible evidence. The [English guide](../g2-d/USER-GUIDE.md),
[Portuguese guide](../g2-d/USER-GUIDE-PT-BR.md) and G3 handoffs cover review
and recovery practice. Inviting public feedback and qualifying a preview
remain separate gates.

| Requirement | Existing implementation | Evidence available | Gap | Action | Criterion |
| --- | --- | --- | --- | --- | --- |
| Verify the original before preparation | Store lease, bounded V1 parser, exact names, sizes and streamed SHA-256 | 225 official Linux baseline tests and canonical history | Existing behavior covered | Preserve schemas, order and diagnostics | Official invalid and valid verification tests stay green |
| Check Firebase and producer compatibility | Pinned CLI and Firestore, Java 25 producer syntax, demo project and default Firestore scope | Format and negative verification suites | Linux native runtime unavailable | Preserve the independent native gate | Wrong envelope/version rejected structurally; actual recovery separately qualified |
| Confine paths and reject aliases | Canonical roots, path grammar, same device, links and identities, case checks | Store, CLI and temporal directory tests | Final recovery namespace was unobserved | Confirm exact final reservation and rebind the known tree to the new name | Report an unconfirmed preparation if final name, layout or identity differs |
| Exclusive disposable destination and preservation | Lowercase reservation, exclusive mkdir and file opens, journaled cleanup | Existing restore conflicts, source mutation and copy tests | No evidence after successful rename return | Exercise missing or altered final copy and occupied destination | No false success, original hashes stable, no overwrite |
| Verify destination independently | Separate streamed hash of copied payload under staging | Existing corruption-in-copy fixture | Checked identity not tied to exposed name | Recheck final structural observations without an additional payload pass | Verified bytes map to the intended final directory before prepared status |
| Handle failure, cancellation and interruption | Precommit cancellation, ambiguous rename handling, lease ownership and cleanup | POSIX signal, fault, release and unknown-rename cases | Hard interruption and new confirmation boundary lack dedicated evidence | Deterministic process fixtures and no replay | SIGKILL leaves owned remnants, lease blocks another attempt |
| Report and retain ambiguous outcome | Structured result and sanitized diagnostics | Existing text/JSON and inspection tests | Successful rename return could bypass ambiguity policy | Add confirmation issue phase and reuse hold states | IO_FAILED/6, unknown preparation, retained lease and no cleanup |
| Preserve strict durability | Backup alternative A, file sync during restore, Windows directory sync qualification gap | Historical EPERM and backup incomplete result; Linux fault tests | Physical qualification needed | Preserve policy and document separate tests | Windows incomplete publication stays IO_FAILED/6 with snapshot ID |
| Native preview readiness | Windows historical readback and existing runbooks | Two populated generations and one empty generation historically | G3 Windows, macOS, Node 26, physical power loss and Linux official JAR unavailable in this run | Provide Windows and independent handoffs | Record each supported platform based on observed tests |
