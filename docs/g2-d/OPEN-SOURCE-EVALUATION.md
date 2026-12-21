# Open-source tooling evaluation

This stage uses the maintained Node 24 and npm toolchain already available in
the Cloud environment. The project's MIT license and private package setting
remain applicable.

| Area | Evaluated | Decision |
| --- | --- | --- |
| Argument parsing | Node literal parser and `util.parseArgs`, Commander (MIT), yargs (MIT) | Use a small grammar table and exact token handling. The historical CLI accepts single-token aliases. The strict `--key=value` grammar, duplicate rejection and eight-token bound require little additional code. General command frameworks would add package updates, transitive audit scope and defaults to configure. |
| Subprocess execution | Node `child_process`, Execa (MIT), Firebase CLI (MIT) | The production CLI does no subprocess execution. Doctor observes absolute PATH candidates with filesystem checks. Tests use Node's subprocess API with separate arguments. Execa adds dependency cost without an operational benefit here. Firebase is an upstream producer and is absent from the test runtime. |
| Configuration validation | Existing strict G2-B validators, Ajv (MIT), Zod (MIT) | Reuse G2-B. Schema libraries would still need the bounded UTF-8, duplicate-key, canonical integer and rooted-file checks. V1 keeps the existing locked dependency graph. |
| CLI tests | Node test runner and spawn, Python standard library, Vitest (MIT), Jest (MIT) | Use the historical Node runner and POSIX pipe fixture. Real signals and capture work directly. JavaScript test frameworks would add a package and runner without improving the boundary coverage. |
| Static analysis | TypeScript strict compiler (Apache-2.0), ESLint (MIT), Semgrep CE and ShellCheck (GPL-3.0) | Run the pinned compiler and Git checks. ESLint, Semgrep and ShellCheck were absent from PATH. The work adds no production shell, and a new analyzer configuration would enlarge the toolchain. |
| Dependency audit | npm audit (bundled npm CLI), OSV-Scanner (Apache-2.0) | Use the configured npm registry with the existing lockfile. OSV-Scanner was not required for a graph of three pinned dev packages. Advisory results reflect the registry at execution time. |
| Failure tests and performance | Node fault hooks and subprocesses, POSIX signals, Python pipes, strace (LGPL-2.1-or-later), hyperfine (MIT/Apache-2.0) | Reuse deterministic fault seams and process signals. Node records wall time and child maximum RSS. Strace was available but unnecessary for the selected phase hooks. Hyperfine and a standalone GNU time executable were absent. |

License labels refer to the projects evaluated. Availability refers to the
selected Linux executor. The evaluation adds no packages and makes no runtime
Firebase or Java compatibility claim.
