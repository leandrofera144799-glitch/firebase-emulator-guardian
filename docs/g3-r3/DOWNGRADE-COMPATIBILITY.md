# Directional V1 compatibility

These results come from synthetic Linux fixtures. R2 and compatible
successors can read stable V1 manifests and numbered previews. The version
field describes the Guardian producer and the V1 format stays in use.

| Operation on a mixed store | R1 (stable-only reader) | R2 and compatible successors |
| --- | --- | --- |
| List | `MANIFEST_INVALID/3` for the whole command, with no partial list | Lists stable and numbered preview generations |
| Verify or restore a known stable ID | Supported in the observed fixture | Supported in the observed fixture |
| Verify or restore a preview ID | `MANIFEST_INVALID/3`. Restore stays `not-prepared`. No mutation or removal of the generation | Reads, verifies and can prepare a new disposable copy |
| Backup with available lease | Appends a stable generation | Appends a numbered preview generation |
| Lease busy or identity uncertain | `STORE_LOCKED/4` on guarded commands | Same failure contract |

The known safe rejection releases the lease. An uncertain operation still
requires the documented preservation and inspection procedure. Record
stable IDs before upgrading. Use a compatible reader for mixed stores.
If you need routine operation with the old CLI, create a separate store.
Keep manifests, generations and lease state intact. Avoid manual manifest
edits, deletion, automatic lease removal or replay as list recovery.

## Resumo em português

A R2 e sucessoras compatíveis leem V1 estável e preview numerada. A R1
rejeita preview e a listagem inteira do store misto com `MANIFEST_INVALID/3`,
sem resultado parcial. Um ID estável conhecido ainda pode ser verificado
ou restaurado, e backup pode acrescentar uma geração estável quando a
lease permite. A tentativa de restore preview fica `not-prepared` e
preserva a geração. A rejeição conhecida libera a lease. Lease ocupada
ou incerta mantém `STORE_LOCKED/4` para comandos guardados.

Registre os IDs estáveis antes de atualizar. Use leitor compatível em
stores mistos e prefira um store separado caso precise operar na R1.
Preserve manifestos, gerações e leases. Em incerteza, siga o procedimento
de inspeção. [Lease recovery](../g3-r2/LEASE-RECOVERY-PROCEDURE.md)
