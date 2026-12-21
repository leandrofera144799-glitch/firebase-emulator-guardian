# Roadmap

| Stage | Outcome | Gate |
| --- | --- | --- |
| G1 · Research and design | Identify the gap, compare alternatives, define the prototype and its safety limits. | Owner reviews the dedicated G1 branch and approves G2. |
| G2 · Compatibility spike and prototype | Demonstrate a local default-Firestore export and restore. Build the manual snapshot CLI behind the verified adapter. | A real readback after cold import, stable behavior on interruption, and repeatable tests on three OS families. |
| G3 · Public preview | Publish English usage and recovery guides, a complementary pt-BR quickstart, contribution materials and synthetic examples. Invite workflow feedback. | Same-version release matrix passes and maintainers can investigate reports with safe reproductions. Any npm release needs separate approval. |
| G4 · Scheduling and retention | Add foreground watch or scheduler recipes based on observed demand. Introduce prune planning and then guarded apply. | Crash, time drift, long export, lock recovery and selective deletion tests. Adoption feedback informs whether to ship separate commands. |
| Future · Broader scope | Qualify Auth, RTDB and Storage one at a time. Evaluate additional Firebase CLI versions and cross-version restores. | A documented real round trip and a readable support matrix per new combination. Named databases, Datastore and Data Connect require separate evidence. |

Track milestones and blockers publicly once the owner approves. Prioritize getting a verified import back into a real workflow over adding more commands or supported surfaces.
