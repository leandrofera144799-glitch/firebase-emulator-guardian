# Independent account E · G3-E-R1 sources

The eight preserved source/evidence files originated in the authenticated
G3-E-R1 ZIP (5,684,991 bytes, SHA-256
`89e60cd60ad2e838884c44b8f700d08bc66dabbeb5312b5882156d8429bfb9bc`).
Account E authored the scripts and original conclusions. In this copy,
`scripts/independentes.test.mjs` is named `independentes.mjs` to keep it
outside automatic official test discovery; its bytes are unchanged.
Other file paths in the preserved documents refer to the authenticated ZIP
layout, which retains the complete original reports and evidence.

On the measured Linux lane, from the checkout, use a private disposable
temporary directory and run:

```sh
npm ci --ignore-scripts --offline
npm run build
AUDIT_CHECKOUT="$(pwd)" TMPDIR="$(mktemp -d)" \
  node --test regression/g3-r2/audit/independentes.mjs
```

The fixture creates only synthetic temporary stores. The fault preload
expects its controlled fixture path. Cases I01–I27 retain their original
assertions and attribution. In particular I08 simulates a manual move only
in a private lab; I26–I27 stop with divergent owner bytes or syntax.
The historical 56, 84 and 15 cases have no executable sources here.
