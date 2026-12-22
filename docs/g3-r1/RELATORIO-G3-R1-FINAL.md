# Firebase Emulator Guardian · Relatório final G3-R1

A candidata está pronta para auditoria no commit filho da G3
`3b8943e6be77198c54b5af4928a8d4998bf4a508`, branch isolada
`guardian/g3-r1-public-preview`. A main de referência é
`748acbeffe2a4069a9b1b4fb6023386578b2400b`, árvore
`9e0c0b6ad36efe274f6f3494a252e6f878290d99`. Código de produção, contratos,
testes oficiais, histórico e regras de durabilidade foram preservados.

| Achado | Resultado |
| --- | --- |
| G3E-01 | Procedimento de inspeção manual documentado e 6/6 ensaios descartáveis aprovados. O caso íntegro demonstrou quarentena autorizada em fixture quiescente, sem replay. Os outros cinco conservaram lease e reserva. |
| G3E-02 | Guias em inglês e pt-BR, primeira execução sintética, recuperação, compatibilidade, templates e segurança disponíveis. O tarball privado foi instalado e executado em prefixo limpo. Abertura pública, canal de segurança e qualificação nativa dependem do proprietário. |
| G3E-03 | Originais Base64 e TSV externo autenticados. Manifesto externo da G3 6/6. Decodificar o Base64 reproduz o bundle original. |
| G3E-04 | ZIP G2-E-R1 de 84.166 bytes e 40/40 entradas autenticadas. Quatro probes recuperados foram reexecutados; seis ensaios do produtor e a cobertura oficial estão rastreados. O conjunto original de 56 segue indisponível. A substituição exige aprovação explícita da auditoria independente. |
| G3E-05 | Sem mudanças no caminho de produção e sem nova comparação temporal. A medição independente de −5,8% e +4,0% registra que o aumento histórico de 12,2% não foi reproduzido. A proteção pós-rename permanece. |
| G3E-06 | Política A mantida. Linux nativo BLOCKED por HTTP 403 histórico; NTFS fsync FAIL histórico; Unicode nativo continua aberto. Windows G3-R1, macOS, Node 26, filesystem de rede e perda real de energia NOT_RUN. |

No Linux, a main passou com 225/225 e a G3 original passou com 233/233 antes
das mudanças. A suíte final passou com 233/233, com build e typecheck. Os
147 registros históricos e os 19 registros de alteração da G3 conferiram
nos blobs Git. A auditoria npm retornou zero avisos. Nenhuma dependência foi
adicionada. A proposta de versão é `0.1.0-preview.1` e o pacote testado
permanece privado em `0.1.0`.

O [procedimento de lease](LEASE-RECOVERY-PROCEDURE.md) exige prova de
quiescência, identidade e conteúdo antes de qualquer intervenção. Se uma
dessas provas faltar, a decisão é preservar e parar. A auditoria deve
revisar o [mapa de regressões](REGRESSION-COVERAGE-MATRIX.md) e a
[matriz de fechamento](FINDINGS-CLOSURE-MATRIX.md). A entrega permanece
local e a prévia pública aguarda autorização.
