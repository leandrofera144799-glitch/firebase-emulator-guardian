# Relatório G2-D-R2

A R2 corrige os dois achados da auditoria operacional em dois arquivos de
produção da CLI. O backup recusa um store permanente dentro de
`recovery/` durante o preflight. A saída textual de `verify` e `list`
agora imprime o estado da lease e o diagnóstico primário do erro composto.

| Achado | Resultado |
| --- | --- |
| G2-D-R1-F01 | PASS. Backup e dry-run recusam a área reservada sem criar lock, staging ou geração. Sete casos dirigidos. |
| G2-D-R1-F02 | PASS. Texto e JSON preservam o resultado composto, inclusive o código e exit primários. Quatro casos dirigidos. |

A base autenticada foi o commit local G2-D `999c584bf3de6979c6ee2d66cfb69a9bf8a6eabf`,
com árvore `33fafdcf010f69b7baf574748280f03d398983fe`. O bundle anterior
confirmou a referência da branch e o Git remoto confirmou a main oficial.
A candidata R2 tem um único pai. A autoria e o committer usam a identidade
Git configurada no executor. Os IDs e a estatística completa do diff
constam dos arquivos de evidência.

A suíte oficial passou **224/224**, com **213** casos anteriores reconciliados
por nome e ocorrência e **11** novos. Foram confirmados **139/139** registros
anteriores de manifestos e **3/3** barreiras SIGKILL. O caminho de publicação,
o protocolo de lease, o preparo de restore e as APIs de armazenamento
continuam cobertos pelos testes históricos. O lockfile e o esquema JSON
continuam os mesmos.

O resultado foi observado em Linux local com Node 24, usando apenas
exports sintéticos. Firestore nativo Linux permanece **BLOCKED** pelo HTTP
403 histórico. Windows G2-D, macOS, Node 26, filesystems de rede e perda real
de energia permanecem **NOT_RUN**.

[Correções](FIXES-F01-F02.md) · [Matriz](TEST-MATRIX.md) · [Reconciliação](REGRESSION-COMPARISON.md) · [Checkpoint](CHECKPOINT.md)
