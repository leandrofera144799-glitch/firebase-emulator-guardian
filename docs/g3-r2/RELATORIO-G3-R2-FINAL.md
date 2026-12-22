# Firebase Emulator Guardian · Relatório final G3-R2

Candidata privada de distribuição `0.1.0-preview.1` pronta para auditoria
dirigida e qualificação local, na branch `guardian/g3-r2-release-candidate`.
A base direta é G3-R1 `2a32ddad84e72d3d94285ccddc7cebd6a2376351`, árvore
`85f1a269a6854dc928cb36bb5c920ec54bc1b8f1`, descendente da G3 original e
da main oficial fixadas no pedido.

| Achado | Resultado |
| --- | --- |
| G3E-01 | Procedimento da lease especifica formato exato de owner, conteúdo, identidades, ancestrais, quiescência e autorização. I26/I27 confirmam parada diante de conteúdo divergente ou inválido. Ocorrência real sem evidência suficiente continua BLOCKED. |
| G3E-02 | Tarball privado com versão efetiva, instalação offline, documentação e guias de manutenção atualizados. Os dois links antes quebrados agora resolvem. A validação recursiva passou com 33 referências relativas em 22 documentos. |
| G3E-03 | Fechamento independente anterior preservado. O manifesto externo G3-R1 e o bundle correspondente também foram conferidos. |
| G3E-04 | Conta E aceitou tecnicamente a cobertura substituta no recorte sintético Linux. Os 27 casos recuperados desta auditoria foram reexecutados com a origem preservada. A ratificação do proprietário está pendente. Os 56, 84 e 15 históricos seguem indisponíveis e sem reexecução. |
| G3E-05 | Nenhum benchmark novo. O diff compilado em relação à G3-R1 é limitado à gramática da versão Guardian. |
| G3E-06 | Política A permanece. Homologação desta versão em Windows, macOS, Node 26, rede e perda de energia segue NOT_RUN. Firestore Linux continua BLOCKED por HTTP 403 histórico. Durabilidade integral NTFS segue FAIL histórico e o caminho Unicode nativo permanece aberto. |

A auditoria fornecida foi autenticada por tamanho e SHA-256, 102 entradas,
101/101 registros internos e igualdade dos quatro documentos anexados. A
suíte oficial passou 233/233. Os seis ensaios do produtor, quatro probes
recuperados e 27 testes de origem independente passaram em suas respectivas
execuções. Os 147 registros históricos e invariantes de segurança foram
preservados. A instalação limpa executou o shim Linux, reportou a versão
correta e validou bytes do restore e metadados do produtor.

O [handoff Windows](WINDOWS-HANDOFF.md) especifica a homologação local do
tarball exato, com dois conjuntos populados e um vazio, importação a frio
e readback REST independente. A [prontidão de release](RELEASE-READINESS.md)
registra os passos externos de canal privado, ratificação, escopo e
publicação. A entrega continua privada e local.
