# Fechamento G3E-01 a G3E-06

| Achado | Estado nesta revisão | Condição residual e responsabilidade |
| --- | --- | --- |
| G3E-01 · Lease | **PASS para correção documental e ensaio controlado. BLOCKED para intervenção real sem prova.** | Runbook define formato e correlação de `owner`, identidade, ancestrais, quiescência e autorização. I26/I27 e demais I e LR passaram. A evidência em caso real e a decisão de intervenção dependem do proprietário. [I01–I27](resultados/i01-i27.tap) |
| G3E-02 · Distribuição | **PASS para tarball privado e correção dos links. Publicação pendente.** | Fixar nota de downgrade e linguagem da versão distribuível. Congelar metadados, validar pacote final, confirmar triagem e canais privados e obter decisão do proprietário. [Pacote](resultados/pacote-independente.log) · [Sequência](SEQUENCIA-PUBLICACAO.md) |
| G3E-03 · Artefatos originais | **PASS · fechado preservado.** | Pins Base64 e TSV originais conferidos dentro do ZIP R1 autenticado. [Autenticação](resultados/autenticacao.log) |
| G3E-04 · Cobertura substituta | **PASS técnico para sintético Linux. Ratificação pendente.** | 27 ensaios de origem independente preservados e reexecutados, mais 18 novos. O ZIP original é reproduzível ao lado do subconjunto versionado. Acervos 56, 84 e 15 permanecem BLOCKED para reexecução histórica. [Preservação](resultados/preservacao.log) · [Inventário](INVENTARIO-EXECUTAVEL.tsv) |
| G3E-05 · Desempenho | **PASS para diff limitado. FAIL histórico de reprodução de +12,2%.** | Três módulos compilados divergentes, 17 idênticos. Benchmark atual NOT_RUN. [Diff](resultados/diff-compilado.log) |
| G3E-06 · Plataformas | **Apto a iniciar qualificação com toolchain verificada. Homologação pendente.** | Firestore nativo Linux BLOCKED histórico, NTFS integral FAIL histórico, caminho Unicode aberto. Windows, macOS, Node 26, rede e perda real de energia NOT_RUN. Validar o digest distribuível no alvo físico aprovado. [Handoff](HANDOFF-WINDOWS.md) |
