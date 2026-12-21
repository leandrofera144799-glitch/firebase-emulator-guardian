# Matriz de testes G2-D-R2

| Validação | Resultado | Escopo |
| --- | --- | --- |
| Reprodução original F01 | PASS | Dry-run aprovado e geração publicada dentro de recovery observados no commit original |
| Reprodução original F02 | PASS | stderr incompleto e JSON íntegro observados no commit original |
| F01, testes novos | PASS | 7 casos com raiz e descendentes de recovery, alias de caixa, backup e dry-run sem mutação, caminhos com espaços, sobreposição, confinamento e leitura de gerações anteriores |
| F02, testes novos | PASS | 4 casos com verify e list, equivalência de JSON, falha composta, stdout/stderr fechados e publicação única com EPIPE |
| Suíte oficial original | PASS | 213/213 |
| Suíte oficial R2 | PASS | 224/224, dos quais 213 anteriores e 11 novos |
| Casos dirigidos de diagnóstico da G2-C | PASS | Reexecução de diagnósticos de verificação, diretórios publicados e observações temporais |
| Invariantes G2-C | PASS | 16 invariantes avaliados pelos testes oficiais e pelo mapa de cobertura existente, no escopo Linux local |
| Barreiras históricas SIGKILL | PASS | 3/3 em criação de lock, antes e depois de rename |
| Manifestos preservados | PASS | 139/139 blobs nos commits canônicos, incluindo os 54 da G2-D original |
| Build e typecheck | PASS | Compilador e lockfile históricos |
| Smoke e npm pack dry-run | PASS | Fluxo sintético e inventário de distribuição |
| git diff --check e git fsck --full --strict | PASS | Diff e objetos Git íntegros |
| Importação do bundle | PASS | Importação isolada e conferência da revisão, pai único, árvore e manifesto R2 |
| Firestore 1.23.0 nativo no Linux | BLOCKED | HTTP 403 histórico do artefato |
| Windows G2-D, macOS, Node 26, filesystems de rede e perda real de energia | NOT_RUN | Qualificações pendentes |

O escopo dos invariantes e seus testes históricos está documentado nas
matrizes [G2-C](../g2-c/INVARIANTS.md) e [G2-D](../g2-d/TEST-MATRIX.md).
As reexecuções dirigidas são subconjuntos da suíte oficial. Os 71 testes
independentes históricos, os 41 testes operacionais e as três sondagens
citados na auditoria da conta E são resultados da auditoria anterior.
