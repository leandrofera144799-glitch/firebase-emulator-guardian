# Evidence preservation

The essential fixtures and runners live in `examples/synthetic/` and
`regression/g3-r1/`. The recovered files are byte-identical to their
`scripts/` names in the authenticated 84,166-byte G2-E-R1 producer ZIP.
No raw archive, volatile log, credential or workspace path is committed.

| File under regression/g3-r1/recovered | SHA-256 | Use |
| --- | --- | --- |
| `cli-smoke.mjs` | `640f0eed9edebd095846c7316ca1c23e06d425c7d6fb5f7aa74bbb81b2866bd6` | Re-executed against G3-R1 |
| `durability-fault-probe.mjs` | `7f56df145e9a728b39a4e3420540d80c8449433c4a829cb528a99fa344210924` | Six recovered fault checks re-executed |
| `esm-probe.mjs` | `915b278ab6ce7d53e258d447735db56941e10d5871905a835440854742d11d3a` | Re-executed portable file-URL probe |
| `filesystem-probe.mjs` | `9bcaadccbbbd34fe41cb518c4f48b0a65bf0534f37c04b1ce3d6c9a7328af253` | Re-executed host filesystem probe |
| `ArgProbe.java` | `b7b4f43b3b9eb206a9da806b0eda3c7d0e671a57e35f041217d01753afd345a6` | Retained for Windows argv qualification, NOT_RUN |

The archive's coverage and historical numbers remain in
[Historical evidence](HISTORICAL-EVIDENCE-STATUS.md). The
[regression map](REGRESSION-COVERAGE-MATRIX.md) links case identifiers,
reproduction commands and results. New source and evidence have a
changed-file SHA-256 inventory. The separate transfer manifest covers
the patch, bundle, bundle Base64, report, ZIP and external inventory.
The reviewer can replay the checks without Codex storage. Preserve
attribution to the G2-E-R1 producer and confirm redistribution provenance
before launching the preview.
