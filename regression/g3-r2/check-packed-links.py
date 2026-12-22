"""Verify relative Markdown references against the files in the actual npm tarball."""

import posixpath
import re
import sys
import tarfile
from collections import Counter
from urllib.parse import unquote, urlsplit

INLINE = re.compile(r"!?\[[^\]\n]+\]\(\s*(?:<([^>\n]+)>|([^\s)]+))(?:\s+['\"][^\n]*?['\"])?\s*\)")
DEFINITION = re.compile(r"^\s{0,3}\[[^\]\n]+\]:\s*(?:<([^>\n]+)>|([^\s]+))", re.M)
FENCE = re.compile(r"^[ \t]*([~]{3,}|" + chr(96) + r"{3,})")
HEADING = re.compile(r"^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$", re.M)


def prose(markdown):
    fence = None
    for line in markdown.splitlines():
        match = FENCE.match(line)
        if match is not None:
            marker = match[1]
            if fence is None:
                fence = marker
            elif marker[0] == fence[0] and len(marker) >= len(fence):
                fence = None
        elif fence is None:
            yield line


def headings(source):
    counts = Counter()
    result = set()
    for heading in HEADING.findall(source):
        slug = re.sub(r"[^\w -]", "", heading.lower()).replace(" ", "-")
        sequence = counts[slug]
        result.add(slug if not sequence else f"{slug}-{sequence}")
        counts[slug] += 1
    return result


def main(archive):
    with tarfile.open(archive, "r:gz") as tar:
        members = {m.name.removeprefix("package/"): m for m in tar.getmembers() if m.isfile()}
        docs = {
            name: "\n".join(prose(tar.extractfile(member).read().decode("utf-8")))
            for name, member in members.items() if name.endswith(".md")
        }
    links = 0
    failures = []
    for name, source in sorted(docs.items()):
        for pattern in (INLINE, DEFINITION):
            for angle, bare in pattern.findall(source):
                ref = angle or bare
                url = urlsplit(ref)
                if url.scheme or url.netloc:
                    continue
                links += 1
                raw = unquote(url.path)
                target = posixpath.normpath(posixpath.join(posixpath.dirname(name), raw)) if raw else name
                if raw.startswith("/") or target not in members or (
                    url.fragment and target in docs and unquote(url.fragment) not in headings(docs[target])
                ):
                    failures.append(f"{name}: {ref}")
    for error in failures:
        print(error, file=sys.stderr)
    print(f"{len(docs)} documents; {links} relative references; {len(failures)} broken")
    return bool(failures)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
