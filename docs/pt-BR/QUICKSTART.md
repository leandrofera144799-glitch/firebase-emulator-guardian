# Guia rápido em português

A candidata publicável é `0.1.0-preview.1`. Confira o SHA-256 do tarball
`firebase-emulator-guardian-0.1.0-preview.1.tgz` com o manifesto da entrega.
Para instalar offline em prefixo descartável no Linux:

~~~sh
tarball="$(pwd)/firebase-emulator-guardian-0.1.0-preview.1.tgz"
grep '  firebase-emulator-guardian-0.1.0-preview.1.tgz$' SHA256SUMS.txt | sha256sum -c -
prefix="$(mktemp -d)"
npm install --prefix "$prefix" --offline --ignore-scripts --no-audit --no-fund "$tarball"
"$prefix/node_modules/.bin/firebase-emulator-guardian" --version
~~~

Use o shim instalado e o `examples/synthetic/setup.mjs` do pacote para
repetir o fluxo abaixo. Em um checkout revisado, use Node.js 24.22.3. No Linux, a execução local foi
validada com npm 11.19.1. O exemplo usa bytes sintéticos. Para exportações
reais em uma plataforma qualificada, use Firebase CLI 16.0.1, o artefato
oficial do Firestore Emulator 1.23.0 e Java 25. A evidência Windows é histórica; a candidata ainda aguarda homologação local.

~~~sh
npm ci --ignore-scripts
npm run build
guardian="$(pwd)/dist/cli/bin.js"
demo="$(node examples/synthetic/setup.mjs)"
cd "$demo"
node "$guardian" doctor --config=guardian.json
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --json
node "$guardian" list --config=guardian.json --json
snapshot='cole-o-snapshotId'
node "$guardian" verify --config=guardian.json --snapshot="$snapshot"
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable --json
~~~

A cópia descartável fica em `recovery/trial/export`. Use o destino apenas
após saída 0, `prepared` e lease liberada. A fixture sintética serve para o
fluxo de integridade. A recuperação nativa exige uma importação a frio em
um projeto demo e verificação das leituras.

Para testar um diagnóstico seguro, use `verify --config=guardian.json
--snapshot=invalid`. A saída em texto usa `UNSAFE_PATH` no stderr e código 2.
Com `--json`, consulte `exitCode` e `diagnostic.code`.

O backup no Windows pode retornar IO_FAILED/6 com um `snapshotId` publicado
e durabilidade incompleta. Inspecione o ID antes de qualquer nova tentativa.
Se aparecer `inspection-required`, pause, preserve o store e siga o
[procedimento de recuperação](../g3-r2/LEASE-RECOVERY-PROCEDURE.md).
[Matriz de compatibilidade](../g3-r3/COMPATIBILITY-MATRIX.md)

## Compatibilidade ao voltar para a R1

A R2 e sucessoras compatíveis leem manifestos V1 estáveis e previews
numeradas. A R1 rejeita manifestos preview com `MANIFEST_INVALID/3`. Em
um store misto, `list` falha por inteiro, sem resultado parcial. A R1 ainda
consegue verificar ou restaurar um ID estável conhecido e acrescentar uma
geração estável quando a lease permite. Uma restauração preview rejeitada
fica em `not-prepared`, preserva a geração e respeita o contrato da lease.

Registre IDs estáveis antes da atualização. Use um leitor compatível no
store misto e prefira um store separado para operar novamente na R1.
Preserve os manifestos, as gerações e as leases durante a inspeção.
[Matriz de downgrade](../g3-r3/DOWNGRADE-COMPATIBILITY.md)
