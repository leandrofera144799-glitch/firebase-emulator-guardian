# Firebase Emulator Guardian · Relatório final G3-R3

Candidata preparada para auditoria dirigida e homologação física, na branch
`guardian/g3-r3-publication-candidate`, filha direta de G3-R2
`37c48876f917f0aadf461f8b69a8570a9586405a`. O código de produção e todos
os 20 módulos compilados são idênticos à G3-R2. Lockfile, versões de
dependências e suíte oficial também permaneceram idênticos.

A consulta pública sem credenciais retornou HTTP 404 tanto para o nome
`firebase-emulator-guardian` quanto para `0.1.0-preview.1`.
A disponibilidade é aparente. A posse do namespace e a permissão de
publicação não foram verificadas. Conforme autorização do proprietário,
o pacote está configurado para acesso público e dist-tag `preview`, com
a guarda privada removida na candidata. O tarball privado G3-R2 de
42.660 bytes permanece preservado com seu SHA-256
`7a222267e614bca095ec74a10ff75711f255ba8b3801417e0443ce9dbacd9730`.

A nota de downgrade em inglês e português cobre rejeição integral da
listagem mista pela R1, operação por ID estável conhecido, acréscimo
estável com lease disponível, preservação das gerações e restauração
preview rejeitada como `not-prepared`. A auditoria e os cinco anexos
avulsos foram autenticados. Seus 18 testes de versão são da conta E e
foram reexecutados sem mudança de critérios. O proprietário ratificou
a cobertura substituta exclusivamente no recorte sintético Linux.
Os conjuntos históricos 56, 84 e 15 permanecem indisponíveis.

A validação Linux usou Node 24.22.3 e npm 11.19.1 em overlayfs. Passaram
233/233 testes oficiais, seis ensaios de lease, quatro probes recuperados,
27/27 ensaios de origem independente e 18/18 de versão. Os 147 registros
históricos conferiram. O tarball final, com 47 membros e 44.865 bytes,
foi reproduzido byte a byte e instalado offline. O shim real deu a
versão correta, executou os cinco comandos do fluxo sintético e
preservou inventário e bytes do restore. Os 40 links relativos
verificados em 23 documentos passaram.

A política A permanece. Windows para o digest publicável, macOS,
Node 26, filesystem de rede e perda real de energia ficaram **NOT_RUN**.
Firestore nativo Linux segue **BLOCKED** pelo HTTP 403 histórico.
Durabilidade integral NTFS segue **FAIL histórico** e caminho Unicode
no importador nativo continua aberto. Resultados posteriores devem
entrar na matriz externa vinculada ao digest. Canal privado, triagem,
controle do namespace e autorização de publicação são decisões externas.
