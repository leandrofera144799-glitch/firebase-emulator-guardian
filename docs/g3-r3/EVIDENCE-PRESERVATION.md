# Evidence preservation

The original account E G3-E-R2 ZIP is retained as an external artifact:
12,003,725 bytes, SHA-256
`7fe98b95207eb52aa4f1c73c5966c0802a5866c41e9094ec5006ec88c8bf29bc`.
Outer CRC and 108/108 direct manifest entries passed, including equality
of the five separately attached documents. The contained manifests were
checked recursively against archive members and the authenticated Git
blobs where the evidence carried only a source subset. Earlier audit
ZIPs are preserved externally in their original bytes.

[The V01–V18 sources](../../regression/g3-r3/audit/README.md), fixtures
and inventory excerpt preserve account E's authorship. The original
I01–I27 preservation in G3-R2 is reused and the producer reruns are
recorded separately. No historical unavailable scripts are represented
as recovered. Raw logs, binary inputs, prior bundles and package caches
are kept outside Git. Source hashes and complete release inventories
remain available in the external evidence archive.
