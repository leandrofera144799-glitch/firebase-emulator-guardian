# Firebase Emulator Guardian · Relatório final G3

A G3 entrega uma candidata local para auditoria independente. O restore
agora confirma que o caminho final referencia a cópia já verificada antes
de informar `prepared`. Se a transição ficar ambígua, retorna
`inspection-required` com `IO_FAILED/6`, preserva a reserva e retém a lease.

A base oficial do PR nº 6 é `748acbeffe2a4069a9b1b4fb6023386578b2400b`,
árvore `9e0c0b6ad36efe274f6f3494a252e6f878290d99`. Os pais confirmados, em
ordem, são `c7a32fd6a257a307a106e7b35383b48923f01a03` e
`67c55e2b317f57851f304249f0cbde3d961b26ca`.
A branch é `guardian/g3-safe-recovery`.

## Evidências e decisões

- **Base PASS.** A suíte oficial Linux da base passou com 225/225. Os 147
  registros históricos conferem nos blobs canônicos.
- **Lacuna reproduzida.** Quatro testes dirigidos falharam na implementação
  original. A função podia retornar sucesso mesmo quando o nome final
  estava ausente, os bytes tinham mudado ou a reserva tinha uma entrada
  inesperada. Um quarto teste verificou a mesma falha na saída texto.
- **Candidata PASS.** Build, typecheck e 233/233 testes. As oito regressões
  cobrem o estado final, saída texto e JSON, destino ocupado, falha
  de sincronização, liberação incerta da lease e interrupção controlada.
  As dependências e os 225 testes existentes foram preservados.
- **Desempenho.** No cenário com 302 arquivos, a mediana do restore passou
  de 1.028,79 ms para 1.153,88 ms no ambiente medido. Os volumes lidos e
  escritos permaneceram iguais. A confirmação usa as observações do
  inventário que já foi verificado por leitura em fluxo.
- **Histórico.** Windows G2-E registrou 179 PASS, 0 FAIL, 46 NOT_RUN,
  21/21 negativos e recuperação nativa de duas gerações populadas e
  uma vazia. A auditoria R1 foi informada como APPROVED/APPROVED,
  com 56/56 verificações independentes. São referências anteriores à G3.

## Limitações e revisão

A checagem HEAD do JAR oficial Firestore 1.23.0 recebeu HTTP 403 no túnel.
O fluxo nativo Linux permanece **BLOCKED**. A execução G3 em Windows,
macOS e Node 26, sistemas de arquivos de rede e perda real de energia ficou
**NOT_RUN**. Fsync de diretório NTFS com EPERM é **FAIL** histórico e o
caminho Unicode para importação nativa continua aberto. A alternativa A
preserva o resultado IO_FAILED/6 com ID da geração quando a publicação
Windows tem durabilidade incompleta.

A G3 mantém o modelo de raízes privadas e escritores cooperativos. A cópia
preparada precisa de uma sessão separada para demonstrar importação nativa.
O [handoff Windows](WINDOWS-HANDOFF.md), a [matriz de testes](TEST-MATRIX.md),
o [benchmark](PERFORMANCE-COMPARISON.md) e o
[handoff independente](INDEPENDENT-AUDIT-HANDOFF.md) registram as condições
para qualificação. Integração e G4 aguardam autorização do proprietário.
