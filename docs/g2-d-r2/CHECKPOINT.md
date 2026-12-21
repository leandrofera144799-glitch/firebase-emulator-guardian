# Checkpoint G2-D-R2

| Item | Valor |
| --- | --- |
| Branch R2 | `guardian/g2-d-r2-operational-fixes` |
| Pai único | `999c584bf3de6979c6ee2d66cfb69a9bf8a6eabf` |
| Árvore da G2-D original | `33fafdcf010f69b7baf574748280f03d398983fe` |
| Main oficial | `cfdb3e7f0bf4e1dc336cdd359d0034b714113920` |

O pacote inclui `CANDIDATE.txt` com os IDs da candidata e os dados de autoria
e committer. O bundle carrega o histórico alcançável da branch R2. Para
inspeção isolada:

```sh
git clone -b guardian/g2-d-r2-operational-fixes /path/to/guardian-g2-d-r2.bundle review-r2
cd review-r2
git show -s --format='%H%n%T%n%P%n%an <%ae>%n%cn <%ce>'
git fsck --full --strict
sha256sum --check docs/g2-d-r2/MANIFEST-SHA256.txt
cache="$(mktemp -d)"
npm ci --ignore-scripts --cache "$cache"
npm run build
npm run typecheck
npm test
node --test test/g2-d-r2-operational.test.mjs
node --test --test-name-pattern='real process interruption at' test/snapshot-store.test.mjs
```

O pacote traz o script `reproduce-baseline.mjs` para repetir os dois achados
no checkout construído do pai único. O script recebe o caminho desse
checkout e o caminho de uma pasta privada para as fixtures. Os novos
testes de regressão constituem o equivalente na candidata.
