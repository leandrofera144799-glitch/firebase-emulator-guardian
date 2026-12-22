# Windows qualification · exact 0.1.0-preview.1 tarball

G3-R3 qualification is recorded in the external digest-bound matrix. Use an owner-authorized private disposable
local NTFS volume. Preserve the older qualifications as historical.
[Pinned original Windows procedure](../g2-a/windows/REPRODUCTION.md)

## 1. Toolchain and offline install

Use Node 24.22.3, npm 11.19.1 subject to local confirmation, Firebase CLI
16.0.1, Java 25 and official Firestore Emulator 1.23.0. Record Windows build,
architecture, NTFS volume, Node/npm/Java versions and artifact digests.
Obtain the audited checkout by authenticating the bundle and its tree
against the delivery metadata. Use the existing verified toolchain and
lockfile npm cache. Keep temp paths, cache paths and local test data
private and scoped to this session.

Qualify only the publication candidate recorded in the delivered
`FINAL-ARTIFACT-MANIFEST.tsv` and external matrix. Those files bind the
tested tarball digest to the Git commit, tree and parent. Confirm that
the transfer checksum names the same digest. The earlier private R2
tarball serves only as optional preflight, with a distinct digest.
Stop if the artifact identity differs or if tools, JAR, quiescence or
safe isolation cannot be confirmed. Preserve evidence and existing stores.

From the directory holding the delivered tarball and transfer manifest
(saved as `SHA256SUMS.txt`):

~~~powershell
$Tarball = (Resolve-Path .\firebase-emulator-guardian-0.1.0-preview.1.tgz).Path
$ChecksumLine = @(Get-Content .\SHA256SUMS.txt | Where-Object { $_.EndsWith('  firebase-emulator-guardian-0.1.0-preview.1.tgz') })
if ($ChecksumLine.Count -ne 1) { throw 'Missing or ambiguous tarball checksum' }
$Expected = ($ChecksumLine[0] -split '\s+')[0]
$Frozen = @(Import-Csv .\FINAL-ARTIFACT-MANIFEST.tsv -Delimiter "`t" | Where-Object { $_.section -eq 'artifact' -and $_.path -eq 'firebase-emulator-guardian-0.1.0-preview.1.tgz' })
if ($Frozen.Count -ne 1 -or $Frozen[0].sha256 -ne $Expected) { throw 'Frozen digest mismatch' }
if ((Get-Item $Tarball).Length -ne [long]$Frozen[0].bytes) { throw 'Tarball size mismatch' }
if ((Get-FileHash $Tarball -Algorithm SHA256).Hash -ne $Expected) { throw 'Tarball digest mismatch' }
$Lab = Join-Path $env:TEMP ("guardian-rc-" + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $Lab -ErrorAction Stop | Out-Null
$Prefix = Join-Path $Lab 'local package'
npm.cmd install --prefix $Prefix --offline --ignore-scripts --no-audit --no-fund $Tarball
if ($LASTEXITCODE -ne 0) { throw 'Tarball installation failed' }
$Guardian = Join-Path $Prefix 'node_modules\.bin\firebase-emulator-guardian.cmd'
& $Guardian --version
if ($LASTEXITCODE -ne 0) { throw 'Shim failed' }
& $Guardian --help
~~~

Confirm `0.1.0-preview.1` and use the real `.cmd` shim for doctor, backup,
list, verify, restore and invalid arguments in the installed synthetic
workspace. Create it with
`node (Join-Path $Prefix 'node_modules/firebase-emulator-guardian/examples/synthetic/setup.mjs') $Lab`.
Check restored bytes independently. In the authenticated checkout run
`npm ci --offline --ignore-scripts`, `npm run build`, `npm run typecheck`,
`npm test`, `npm run test:preview` and `npm run test:package`. Record all
skips. Account E's I01–I27 fixture requires the measured Linux contract,
including successful directory sync, and is NOT_RUN on this Windows lane.
Translate applicable cases into a separate NTFS qualification against
alternative A. Include live/uncertain lease, cancellation and checked
destination, and record the source and expected result. Use the
[lease procedure](../g3-r2/LEASE-RECOVERY-PROCEDURE.md) for any real ambiguity.

### Directional version control

Use a separate, synthetic and quiescent store. Create a stable generation
with authenticated R1 and a numbered preview generation with the frozen
shim. Confirm that the candidate can list and verify both, and that R1
rejects the preview and whole mixed list while a known stable ID remains
usable. Check stable append under policy A, byte preservation of both
originals, failed preview preparation and lease results. Keep the
[compatibility rules](DOWNGRADE-COMPATIBILITY.md) and the expected NTFS
publication exit distinct. The Linux I and V fixtures can be adapted
locally only after specifying the expected Windows semantics.

## 2. Native drill, after separate authorization

Authenticate the local official JAR at **139,904,327 bytes**, SHA-256
`05fc86a1b77fd2c2cb145b54a23755a48fdd990699aff2916b8d560bff55867a`.
Compare the pinned Firebase CLI metadata and local file. If either differs
or the artifact is missing, record BLOCKED. Preserve installed originals.

Use an isolated Firestore-only Firebase configuration with a loopback host,
unused dedicated Firestore/hub/logging/websocket ports, and UI disabled.
Use only a `demo-` project. Keep process-level Firebase cache, temp, Java
and Firebase CLI configuration in the private lab. Start in a test session
without Firebase login tokens, cloud credentials, production project
configuration or inherited remote endpoints. Inventory process IDs and
ports before and after each run. Terminate only processes started for the
drill and wait for documented closure before taking a quiescent snapshot.

1. Start three fresh demo sessions and produce two distinct populated
   exports A and B plus one empty export. Use deterministic IDs and types,
   include a string like `ação 漢字` in the document content, and save
   expected REST results before export. Use absolute ASCII fixture paths
   with spaces. Inspect export exit status and digest inventories.
2. For each completed quiescent source use the installed shim's backup
   command with its demo project and source confirmation. Strict policy A:
   record IO_FAILED/6 with `publication: published`, `durability: incomplete`
   and `snapshotId` when publication lacks NTFS directory durability.
   Verify that ID without replaying backup. Run the directory-open/sync
   probe separately and record actual errno. A fault simulation or readback
   does not qualify power loss.
3. Restore each verified ID to its own fresh disposable recovery reservation.
   Require `prepared`, `released` and exit 0. Record source and prepared
   manifest-based exact inventory and SHA-256 before consumption.
4. After shutdown of the original emulator, start a new process with
   `--only firestore --project demo-… --config … --import …` per copy.
   Independently fetch
   `http://127.0.0.1:<port>/v1/projects/<demo>/databases/(default)/documents/<collection>/<id>`
   and confirm IDs, types, values and Unicode text. For the empty export
   use the collection listing and sentinel absence. Distinguish readiness,
   HTTP response and exact data readback. Recheck source export,
   snapshot and prepared copy after each run.
5. Separately copy a verified export to a path containing a non-ASCII
   segment and repeat cold import and REST readback after the ASCII
   control. Preserve the original. Record the launcher, actual argv
   code points (the recovered `ArgProbe.java` can help), CLI output,
   contents and status. Wrong values or readiness without expected
   readback fail the Unicode path gate even with exit zero.

Record PASS, FAIL, BLOCKED and NOT_RUN by subcase, exact artifact digest,
OS/toolchain, volume, reported ID, command exit, pre/post SHA-256 and REST
results. Sanitize any paths, owner tokens or environment secrets before
sharing evidence. Network filesystems, macOS and real loss of power
remain separate.

Record results in the external digest-bound matrix and add evidence references there. A qualification result changes that external record, while qualification of a changed tarball requires a new artifact review.
