# G2-A compatibility spike

> Historical Linux spike report at the G2-A reference commit. For the subsequent Windows manual run and independent documentary audit, see [G2-A-W Windows validation](windows/REPORT.md). Windows evidence does not clear the Linux recovery block.

## Resumo executivo

**A recuperação real ficou bloqueada.** No Linux, executei o Firebase CLI 16.0.1 com Node.js 24.22.3 e JDK 25.0.5.1. O CLI reconheceu o projeto demonstrativo, passou pela checagem de Java e tentou baixar o Firestore Emulator 1.23.0. O proxy retornou HTTP 403 no domínio da distribuição oficial. Sem os bytes validados do JAR, o Firestore não iniciou e não houve exportação nem leitura após restauração.

O controle sem emulador retornou código 1 e deixou o destino ausente. O CLI também rejeitou o Java 21. O Google Cloud SDK ofereceu um JAR Firestore com a mesma versão nominal, mas seu tamanho e SHA-256 divergiram da distribuição exigida pelo Firebase CLI. O roteiro recusou esse arquivo antes do início do Firestore.

A branch parte do merge do PR nº 1, `2797832f76e4c63a6bdc43e1191803668d350888`, e preserva os 13 documentos da G1. O próximo passo é executar o [roteiro local](EXPORT-IMPORT-VALIDATION.md) com o JAR oficial verificado e conferir a recuperação de dois documentos após uma inicialização a frio. Windows e macOS não foram executados. A G2-B aguarda autorização e evidência do teste de recuperação.

## Technical result

The exact Firebase CLI and the major Node and Java targets were available in the Linux workspace. The supported setup command and an actual loopback-configured `emulators:start` both stopped at the same missing dependency. The fallback Cloud SDK download was used for checksum comparison only. The network policy was left in place.

The [compatibility matrix](COMPATIBILITY-MATRIX.md) classifies the result per lane and the [failure scenarios](FAILURE-SCENARIOS.md) separate observed failures from planned probes. The [sanitized terminal excerpts](evidence/native-preflight.txt) and [structured harness result](evidence/linux-preflight.json) record the exercised controls. Startup-to-readback timing, native export size, and emulator resource consumption require a completed run. No Guardian backup engine is included in this stage.
