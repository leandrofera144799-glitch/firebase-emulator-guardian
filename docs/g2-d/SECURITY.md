# Security and operator trust

| Boundary | Controls and qualification limits |
| --- | --- |
| Authorization | A private canonical workspace and configuration base authorize relative paths. Backup requires explicit agreement with the configured demo project. Restore requires a disposable destination under a dedicated private recovery root and the matching manifest project. |
| Filesystem | Reuse bounded names, canonical checks, same-device traversal, no-follow file reads where available, single-link files, identity and change observations. The recovery reservation and files use exclusive creation. Existing destinations and case aliases are refused. Lowercase destination names make racing requests for the same case-folded name contend on one exclusive creation, even across stores. |
| Trust | Private roots and trusted ancestor directories must exclude non-cooperating writers. Node pathname operations cannot provide descriptor-relative race-free confinement against hostile replacement. Same-device bind mounts, Windows ACLs and reparse points require dedicated validation. |
| Cleanup | Cleanup walks the operation's creation journal in reverse, verifies each entry and removes directories non-recursively. Unknown or replaced entries remain. No cleanup path targets published generations. |
| Integrity | SHA-256 comparison verifies consistency with a trusted manifest. Authenticity of a mutually altered manifest and export requires external evidence. Native Firestore import semantics require a separate drill. |
| Automation | No Firebase, Java or shell command is launched by the operational CLI. Doctor checks local file presence only. Dry runs leave no filesystem artifacts. Pending stages and lock states are observations, with no inference from PID or age. |
| Disclosure | Output carries stable codes and status fields, selected generation IDs, and validated version and demo project fields. It omits filesystem paths, inventory names, manifests, raw exceptions, owner contents and export bytes. The internal staging identifier doubles as the owner token and stays on disk. |
| Data protection | Snapshot and prepared bytes retain the export's native representation. Protect the workspace and its backups as sensitive local data. A legacy V1 manifest does not record source paths. The operator dedicates the recovery root and keeps it outside any historical export and active data. |

On POSIX, workspace ownership and access checks use the executing UID and
absence of group/other permission bits on selected private roots. Use trusted
local disk and quiescent input. Windows, macOS, network filesystems and
physical power loss remain outside the G2-D tested environment.
