"""Inventory and compare the authenticated private and candidate npm archives."""
import json
import sys
import tarfile
from hashlib import sha256
from pathlib import PurePosixPath


def members(archive):
    rows = {}
    with tarfile.open(archive, 'r:gz') as source:
        for entry in source:
            name = PurePosixPath(entry.name)
            assert entry.isfile() and name.parts[0] == 'package' and '..' not in name.parts
            assert entry.name not in rows
            data = source.extractfile(entry).read()
            rows[entry.name] = (entry.mode, len(data), sha256(data).hexdigest(), data)
    return rows


def main(private, candidate):
    before, after = members(private), members(candidate)
    prior_meta = json.loads(before['package/package.json'][3])
    candidate_meta = json.loads(after['package/package.json'][3])
    assert prior_meta.pop('private') is True
    assert 'private' not in candidate_meta
    assert candidate_meta.pop('publishConfig') == {'access': 'public', 'tag': 'preview'}
    assert not candidate_meta.get('dependencies')
    old_dist = {p: b for p, b in before.items() if p.startswith('package/dist/')}
    new_dist = {p: b for p, b in after.items() if p.startswith('package/dist/')}
    assert old_dist == new_dist
    # Only the documentation allowlist and publication profile may change.
    del prior_meta['files'], candidate_meta['files']
    assert prior_meta == candidate_meta

    print('status\tpath\tprivate_mode\tprivate_bytes\tprivate_sha256\tcandidate_mode\tcandidate_bytes\tcandidate_sha256')
    for name in sorted(before.keys() | after.keys()):
        old, new = before.get(name), after.get(name)
        status = 'same' if old == new else 'removed' if new is None else 'added' if old is None else 'changed'
        if status != 'same':
            assert name == 'package/package.json' or name.endswith('.md'), name
        def facts(row):
            return ('-', '-', '-') if row is None else (oct(row[0]), str(row[1]), row[2])
        print('\t'.join((status, name, *facts(old), *facts(new))))


if __name__ == '__main__':
    main(*sys.argv[1:])
