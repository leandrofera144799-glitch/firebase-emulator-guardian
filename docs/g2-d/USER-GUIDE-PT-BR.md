# Guia inicial em português

Use Node.js 24 e npm no ambiente Linux testado. No checkout, execute
`npm ci --ignore-scripts` e `npm run build`. O roteiro em inglês mostra
como montar uma fixture sintética reproduzível em uma pasta privada, sem
precisar executar o Firebase. [Configuração e fixture](USER-GUIDE.md)

Defina `guardian` como o caminho absoluto do executável
`dist/cli/bin.js` e entre no workspace privado. Crie o store vazio e o
diretório privado `recovery/` antes de começar. O `guardian.json` V1
contém `schemaVersion`, o `projectId` demo, `firebaseConfig` e `backupRoot`.
Os caminhos da configuração são relativos ao diretório dela.

```sh
node "$guardian" doctor --config=guardian.json
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --dry-run
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --json
node "$guardian" list --config=guardian.json --json
```

Informe a versão Java registrada pelo produtor e confirme que a exportação
terminou e está sem escritores. O Guardian valida as versões registradas no
envelope Firebase. A confirmação do operador registra uma declaração de
quiescência. O dry-run testa as precondições que consegue observar no momento
e mostra o que a execução precisa revalidar.

Atribua a `snapshot` um ID publicado retornado pelo backup ou pela
listagem. A listagem confere a estrutura e o manifesto. Use `verify`
para verificar os arquivos e seus hashes.

```sh
node "$guardian" verify --config=guardian.json --snapshot="$snapshot"
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable --dry-run
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable --json
```

Depois de uma preparação bem-sucedida, a cópia descartável está em
`recovery/trial/export`. Use um destino novo para cada preparação.
A importação a frio e a leitura de confirmação dependem de homologação em
etapa posterior. O Firestore nativo no Linux permanece bloqueado pelo HTTP
403 histórico do artefato.

Se houver lock ocupado, estado incerto ou durabilidade incompleta,
interrompa os escritores e preserve os dados, o store e os artefatos
relacionados. Registre o estado, o código de saída e os IDs retornados para
inspeção pelo proprietário. Uma publicação confirmada pode ter deixado uma
geração visível mesmo quando o código de saída indica falha operacional.
[Saída JSON e códigos](JSON-OUTPUT.md) · [Modos de falha](FAILURE-MODEL.md)
