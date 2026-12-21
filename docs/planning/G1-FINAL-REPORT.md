# Relatório final G1

## Recomendação

Prosseguir com um gerenciador local de snapshots para quem precisa manter o Firebase Local Emulator Suite oficial. A primeira versão deve salvar gerações do banco padrão do Firestore Emulator e demonstrar que uma cópia anterior ainda pode ser importada depois de uma falha. O projeto segue com a licença MIT.

| Pergunta | Conclusão |
| --- | --- |
| 1. Existe uma necessidade real? | Sim, há relatos públicos de exportações interrompidas, perda de cópias e importações que falham. A pesquisa identifica situações concretas, sem estimar a frequência ou a demanda. [Validação](../research/PROBLEM-VALIDATION.md) |
| 2. O que já existe e o que falta? | A CLI do Firebase já exporta durante a execução, importa no início e exporta no encerramento limpo. O fluxo analisado usa o destino indicado pelo usuário e deixa a cargo dele o histórico, as verificações independentes e os testes de recuperação. [Ecossistema](../research/ECOSYSTEM-ANALYSIS.md) |
| 3. Quais alternativas existem? | Firenook é o substituto mais próximo para persistência ao trocar de runtime. Firebase CLI, imagens Docker, firebase-engine, firestore-export-import e restic cobrem partes do fluxo. [Concorrência](../research/COMPETITIVE-ANALYSIS.md) |
| 4. Qual é o diferencial? | Usar a CLI oficial para criar gerações independentes, verificar os arquivos e preparar uma nova pasta de importação, preservando as cópias anteriores e os dados de trabalho. |
| 5. Qual é o menor MVP útil? | Backup manual, listagem, verificação, preparação de restauração e diagnóstico para o banco padrão do Firestore em projeto `demo-`. Histórico verificável e recuperação de uma versão anterior são os critérios centrais. [Escopo](MVP-SCOPE.md) |
| 6. O que é viável? | É viável publicar uma geração completa de forma atômica em sistemas de arquivos locais qualificados, bloquear operações concorrentes do Guardian, verificar SHA-256 e oferecer dry-run e JSON para CI. Agendamento integrado e retenção com exclusão ficam para depois dos testes de segurança. |
| 7. Quais limites devem ser comunicados? | Só se recupera o que chegou a uma exportação utilizável. O SHA-256 detecta mudanças em relação a um manifesto confiável. A importação depende do formato e da versão do emulador. Retomar após perda de energia, proteger contra falha do disco e abranger serviços adicionais exigem evidência ou medidas próprias. [Ameaças](../architecture/THREAT-MODEL.md) |
| 8. Qual arquitetura adotar? | CLI em TypeScript, Node.js 24 e 26 LTS como alvos, Firebase CLI como processo filho sem shell e diretórios separados para preparar e publicar snapshots. A primeira combinação proposta é Firebase CLI 16.0.1, Firestore Emulator 1.23.0 e Java 25. [Arquitetura](../architecture/ARCHITECTURE.md) · [Compatibilidade](../architecture/COMPATIBILITY.md) |
| 9. Como demonstrar confiabilidade? | Criar duas gerações, interromper uma terceira, detectar uma cópia corrompida e importar uma geração anterior em outra sessão. Conferir o documento esperado nas três famílias de sistemas operacionais antes de declarar suporte. [Estratégia de testes](TEST-STRATEGY.md) |
| 10. Qual é o primeiro passo da G2? | Validar exportação e importação reais no ambiente local isolado, com a combinação de versões proposta, e ler um documento de teste após o reinício. Implementar o fluxo do MVP após esse ensaio e mediante aprovação do proprietário. [Plano G2](IMPLEMENTATION-G2.md) |

## Decisões e limites da evidência

O nome recomendado para pacote e executável é `firebase-emulator-guardian`. O pacote npm `guardian` já declara um executável com esse nome curto. A consulta do nome recomendado retornou HTTP 404 na data da pesquisa. A disponibilidade deve ser refeita antes de qualquer publicação.

A pesquisa usou o código oficial versionado, issues públicas, repositórios e registros npm. A rede do ambiente bloqueou o acesso direto ao site de documentação do Firebase. O comportamento foi examinado no código-fonte oficial, com as referências nos documentos. A G1 foi documental. A compatibilidade em execução, a resistência a falhas e a adoção ainda precisam ser demonstradas. A decisão de concentrar o MVP no Firestore padrão reduz o conjunto de dados e versões a qualificar primeiro.

A G2 depende de aprovação do proprietário. O [roadmap](ROADMAP.md) e a [estratégia open source](OPEN-SOURCE-STRATEGY.md) registram as etapas posteriores.
