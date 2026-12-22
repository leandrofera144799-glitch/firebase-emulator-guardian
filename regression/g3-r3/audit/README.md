# Independent account E · G3-E-R2 version audit

The two JavaScript files are byte-identical to account E's original
`scripts/versoes.test.mjs` and `scripts/fixture-versoes.mjs` inside
the authenticated G3-E-R2 ZIP. The entrypoint was renamed to
`versoes.mjs` to keep official test discovery separate. The inventory
retains V01–V18 rows from the original TSV. The preserved matrices keep
their original archive-relative references. No original case was edited.

Build the authenticated G3-R1 revision `2a32ddad84e72d3d94285ccddc7cebd6a2376351`
and a compatible reader checkout with their pinned lockfiles. On Node
24.22.3/Linux with a disposable temp root, run from the candidate:

~~~sh
AUDIT_R1=/absolute/path/to/built-r1 AUDIT_R2="$(pwd)" TMPDIR="$(mktemp -d)" \
  node --test --test-reporter=tap regression/g3-r3/audit/versoes.mjs
~~~

The variable `AUDIT_R2` is the compatible-reader role in the unchanged
test script. It accepts the G3-R3 compiled tree in this producer rerun.
The fixture creates synthetic stores and tests stable and preview V1,
including directional downgrade, mixed lists, leases and rejected
operations. It requires the Linux publication contract. The ZIP
preserves the original logs, source names and attribution separately.
