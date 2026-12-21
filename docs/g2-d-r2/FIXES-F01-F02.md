# Correções G2-D-R2

## G2-D-R1-F01

No commit original, um store configurado em `recovery/configured-store`
passava no dry-run e recebia uma geração publicada. Na R2, o backup compara
`backupRoot` com a área de recuperação da configuração antes de abrir o
store. A comparação usa a política de sobreposição existente, que leva em
conta componentes do caminho e ignora diferenças entre maiúsculas e
minúsculas. Em caso de sobreposição, ambos os modos retornam `UNSAFE_PATH/2`.
O dry-run reporta `preconditions: blocked` e o backup efetivo reporta
`not-published` com falha em `preflight`.

O namespace `recovery/` é relativo ao diretório do arquivo de configuração.
A comparação abrange o próprio namespace e seus descendentes. Caminhos
irmãos como `recovery archives/local store` continuam válidos. A checagem
do store é compartilhada com a autorização de restore. `list`, `verify` e
`doctor` continuam disponíveis para inspecionar gerações anteriores
sob uma configuração que a R2 recusa para backup.

## G2-D-R1-F02

No commit original, o JSON continha o diagnóstico primário e o estado da
lease, enquanto o stderr textual continha apenas a primeira linha. A
formatação operacional agora imprime os campos sanitizados existentes no
diagnóstico composto em uma única escrita. Por exemplo:

```text
STORE_LOCKED: The snapshot store is locked.
exitCode: 4
state: unconfirmed
verification.code: SNAPSHOT_MISSING
verification.exitCode: 3
```

Em `list`, um manifesto faltante seguido de falha na liberação da lease
imprime `verification.code: MANIFEST_INVALID` e `verification.exitCode: 3`.
Diagnósticos simples mantêm a primeira linha histórica. O JSON V1 mantém
os mesmos campos, mensagens e códigos. Falhas de transporte usam o
tratamento existente de saída, com exit 6. Os campos são construídos com os
códigos e estados públicos. Os testes exercitam a saída em processos
reais, com falhas sintéticas de filesystem.
