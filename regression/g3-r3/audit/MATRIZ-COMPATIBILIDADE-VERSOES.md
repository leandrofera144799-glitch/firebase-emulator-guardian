# Compatibilidade entre G3-R1 e G3-R2

O cabeçalho continua `schemaVersion: 1`. A mudança é uma ampliação da gramática de `producer.guardianVersion`, de versão estável canônica para estável ou `-preview.N` numerada. A compatibilidade é direcional. Os resultados abaixo foram exercitados em Linux overlayfs com Node 24.22.3.

| Store ou entrada | G3-R1 `0.1.0` | G3-R2 `0.1.0-preview.1` | Evidência |
| --- | --- | --- | --- |
| Manifesto V1 estável canônico | Lê, verifica e restaura | Lê, verifica e restaura com inventário e cópia independentes | V02, V06, V11 |
| Manifesto V1 preview numerado | Rejeita com `MANIFEST_INVALID/3` | Lê, verifica e restaura | V01, V03, V05, V12 |
| Store misto, listagem | Rejeita a listagem completa, sem resultado parcial | Lista todos os IDs com validação estrutural, integridade pendente de verify | V04, V05, V07 |
| Store misto, `verify` e `restore` pelo ID estável | PASS para ID conhecido | PASS | V02, V06 |
| Store misto, `verify` e `restore` pelo ID preview | `MANIFEST_INVALID/3`. Restore fica `not-prepared`. Lease liberada | PASS | V03, V05 |
| Backup em store misto com lease livre | Cria nova geração estável sem apagar as anteriores | Cria nova geração preview sem apagar as anteriores | V07, V08 |
| Lease ocupada ou incerta | `STORE_LOCKED/4` nos comandos guardados | `STORE_LOCKED/4` nos comandos guardados | V09, V10 |
| Produtor com tipo inválido, whitespace, controle, quebras de linha, zeros iniciais ou sintaxe inválida | Estável inválido ou preview devolvem `MANIFEST_INVALID/3` | Rejeita os valores inválidos com `MANIFEST_INVALID/3`. Aceita preview canônica | V05, V11–V15, V18 |
| Produtor com 64 caracteres ou 65 caracteres | Limite V1 64 | 64 conforme gramática. 65 devolve `INPUT_LIMIT_EXCEEDED/2` | V11, V12, V14, V15, V17, V18 |
| Metadado sintético do pacote, fora do artefato | CLI antigo podia exibir componente estável com zero inicial e versão acima de 64 | CLI rejeita zero inicial. Ainda exibe versão canônica acima de 64, que o manifesto recusa | V17, V18 |
| Payload modificado sem mudança de tamanho | Garantia herdada | `INVENTORY_MISMATCH/3`, sem exposição do destino | V16 |

Nas linhas de falha CLI exercitadas, a saída de texto usa o código estável em stderr e mantém a saída de resultado conforme o comando. JSON usa envelope V1 em stdout, com `diagnostic.code` e exit code concordantes com o processo. Métodos de domínio foram usados nos testes de gramática, além dos testes com subprocessos nos comandos operacionais.

Para operar um store misto, Registre os IDs estáveis antes da transição. Use a R2 para inventariar um store misto e verificar ou restaurar gerações preview. Se voltar à R1, preserve ambos os formatos e as leases. Prefira um store separado para voltar a um fluxo R1 rotineiro. Evite editar os campos de manifesto ou remover gerações para recuperar a listagem antiga. [Ensaios independentes](resultados/versoes.tap)
