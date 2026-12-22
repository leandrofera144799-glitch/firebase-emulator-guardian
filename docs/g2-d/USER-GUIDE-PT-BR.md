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

## Publicação e importação nativa no Windows

No Windows, o Guardian sincroniza os arquivos do snapshot e o manifesto.
Quando o rename termina e a lease é liberada, retorna
`published-durability-incomplete`, `IO_FAILED` (exit 6) e o
`snapshotId` publicado. Sem confirmação da sincronização dos diretórios
no Windows, a geração pode estar visível com durabilidade incompleta.
No Linux testado, o exit 0 do backup exige a sincronização de diretórios
antes e depois do rename e a liberação bem-sucedida da lease.
A sincronização bem-sucedida reflete o resultado da operação no filesystem.
A sobrevivência a uma perda real de energia exige homologação separada.

Após exit 6 com ID publicado, preserve a exportação e o store. Leia os
campos de publicação, durabilidade e problemas do resultado. Use `doctor`
e, com o store sem escritores e a lease liberada, use `list` e
`verify --snapshot=<id-publicado>`. A verificação confirma a integridade
atual em relação ao manifesto. Se a publicação ou a liberação da lease
estiver incerta, preserve os artefatos para inspeção pelo proprietário
antes de prosseguir. Evite repetir o backup como etapa de recuperação.

Para importação a frio no Firestore nativo nas versões Windows testadas
pelo proprietário, use cópia descartável cujo caminho completo até a
exportação seja ASCII. Caminhos ASCII com espaços funcionaram quando
passados como um único argumento. O proprietário observou dados Unicode
íntegros nos documentos e falha de importação nativa com `Ω` no caminho.
A gramática ASCII portátil do Guardian para referências relativas de
arquivos é uma restrição distinta. Homologue a importação e a leitura de
confirmação nativas separadamente da verificação pelo Guardian.
