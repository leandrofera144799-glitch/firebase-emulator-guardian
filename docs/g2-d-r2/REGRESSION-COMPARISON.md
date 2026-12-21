# Comparação de regressão

| Etapa | Casos |
| --- | ---: |
| Candidata G2-D original, suíte oficial | 213 |
| Casos anteriores na R2, reconciliados por nome e ocorrência | 213 |
| Casos novos F01 | 7 |
| Casos novos F02 | 4 |
| Total oficial G2-D-R2 | 224 |

`logs/test-reconciliation.log` lista cada nome e a respectiva multiplicidade
na revisão original e na R2. A reconciliação compara a suíte R2 com a soma
das contagens da suíte original e do arquivo dirigido. Todos os testes
anteriores foram preservados. As três barreiras SIGKILL e a reexecução
dirigida G2-C são subconjuntos dos 213 casos anteriores.

Os cinco manifestos históricos mais o manifesto da G2-D original cobrem
13, 11, 26, 15, 20 e 54 registros. `logs/historical-manifests.log` registra a
conferência dos 139 hashes por blob nos respectivos commits canônicos.
O manifesto R2 cobre os dois arquivos de produção alterados, o teste novo e
os documentos R2. Os manifestos anteriores guardam seus escopos por revisão.
