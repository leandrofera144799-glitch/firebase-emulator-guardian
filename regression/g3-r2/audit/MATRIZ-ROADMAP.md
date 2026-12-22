# Roadmap, estratégia e experiência da prévia

Referências canônicas da main autenticada. [Roadmap](fontes-executaveis/docs/planning/ROADMAP.md) · [Estratégia open source](fontes-executaveis/docs/planning/OPEN-SOURCE-STRATEGY.md) · [Estratégia de testes](fontes-executaveis/docs/planning/TEST-STRATEGY.md)

| Requisito | Resultado | Condição ou evidência |
| --- | --- | --- |
| Guia canônico inglês e recuperação | PASS para uso sintético, parcial para operação real | README liga instalação, ciclo e runbook. A rota de intervenção real depende de identidade contemporânea e quiescência. |
| Quickstart PT-BR complementar | PASS sintético | Comandos equivalentes, diagnóstico local e ressalva Windows. O teste executou os trechos do checkout, substituindo apenas a colagem do ID por seleção do retorno de list. |
| Exemplo sintético para iniciantes | PASS | Fixture gerada só com Node, executada no tarball, com bytes conferidos. Indica caminho final e modo de falha seguro. A fixture produz bytes estruturais, por isso cold import e readback não fazem parte desse exemplo. |
| Instalação e distribuição | PASS local, CHANGES REQUIRED para distribuição | Instalação por tarball gerado no checkout e prefixo offline. O README documenta a instalação do checkout. A distribuição exige instruções com o artefato disponível e seu digest. Foi testada a versão 0.1.0 com private=true. O gate npm exige revisão e empacotamento da versão de prévia efetiva, digest e autorização separados. |
| Documentos que acompanham o pacote | FAIL para dois links internos | O tarball omite `docs/g3/INDEPENDENT-AUDIT-HANDOFF.md` e `docs/g2-a/windows/REPRODUCTION.md`, referenciados por handoffs empacotados. Ambos existem no checkout. A falha afeta navegação de suporte/handoff, sem impedir o ciclo sintético. |
| Contribuição e templates | PASS para disponibilização | CONTRIBUTING e templates GitHub cobrem relato de bug, compatibilidade, feedback e PR. A descrição do layout de fontes, um template dedicado de ideias e exemplos de triagem ajudam a cumprir toda a estratégia. |
| Segurança e relato privado | PASS para orientação, BLOCKED para canal comprovado | SECURITY indica reporte privado se disponível e preservação de detalhes. O canal, contato operacional e capacidade de resposta precisam de confirmação do proprietário. |
| Código de conduta e changelog | Ausentes na árvore R1 | Entregáveis previstos na estratégia de manutenção. Definir contato privado real e changelog para a versão adotada. |
| Convite e feedback | PASS para texto e template, BLOCKED para operação pública | O convite é condicional à abertura. Uma reprodução sintética preservada e triada por mantenedor na versão final satisfaz o gate funcional de triagem. Fluxo público e coleta de feedback aguardam decisão do proprietário. |
| Matriz de release da mesma versão | PASS para Linux sintético desta revisão / BLOCKED para o gate original | Evidência Windows é histórica, Linux nativo está bloqueado, outros ambientes ficaram NOT_RUN. O metadado inclui Node 26 e os guias usam referências a toolchain nativa qualificada. Delimitar Linux overlayfs/Node 24 no piloto e corrigir claims até haver qualificação na mesma revisão/versão. |
| Compatibilidade e durabilidade | Parcial | Política A explícita. Não há evidência nova de Windows, macOS, Node 26, rede, queda de energia ou caminho Unicode nativo. Uma promessa de importação a frio tem de ser validada por leitura real do resultado. |

A confirmação do recorte piloto, da triagem e do canal privado precede a abertura. Os links de handoff e a expansão dos materiais de contribuição são corrigíveis sem mudanças de produção. Homologação além do recorte depende das provas de plataforma. [Instalação e links medidos](resultados/pacote-independente.log) · [Parecer](RELATORIO-FINAL.md)
