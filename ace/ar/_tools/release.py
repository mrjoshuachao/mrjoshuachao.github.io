#!/usr/bin/env python3
"""Run python3 ace/ar/_tools/release.py before publishing AR changes.

Stamp the static dependencies from the leaves up, then the HTML + version.txt.
No Node dependencies, changes to Pages configuration or client clock needed.
Use --check to verify a release without writing files.
"""
import argparse
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Quoted, relative URLs in our HTML, module imports, Worker URLs and fetch calls.
URL = re.compile(rb"""(?P<quote>["'])(?P<file>(?:\./)?[\w./-]+\.(?:js|css|mind|webp|svg|pdf))(?:\?v=[\w.-]+)?(?P=quote)""")
RELEASE = re.compile(rb'data-release="[a-f0-9]*"')


def digest(data):
    return hashlib.sha256(data).hexdigest()[:16].encode()


def build():
    updated = {}
    ids = {}

    def stamp(path):
        if path in ids:
            if ids[path] is None:
                raise ValueError(f"Circular import at {path}")
            return ids[path]
        ids[path] = None
        data = path.read_bytes()

        def replace(match):
            filename, q = match['file'], match['quote']
            target = (path.parent / filename.decode()).resolve()
            target.relative_to(ROOT)
            return q + filename + b'?v=' + stamp(target) + q

        # Keep bundled third-party sources intact. MindAR's internal chunks
        # already have content IDs in their filenames.
        if path.parent == ROOT and path.suffix in {'.html', '.js', '.css'}:
            data = URL.sub(replace, data)
        if path == ROOT / 'index.html':
            data, count = RELEASE.subn(b'data-release=""', data)
            if count != 1:
                raise ValueError('Missing or duplicate release marker')
            version = digest(data)
            data = RELEASE.sub(b'data-release="' + version + b'"', data)
            updated[ROOT / 'version.txt'] = version + b'\n'
        ids[path] = digest(data)
        updated[path] = data
        return ids[path]

    stamp(ROOT / 'index.html')
    return updated


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    files = build()
    changed = [p for p, data in files.items() if not p.exists() or p.read_bytes() != data]
    if args.check and changed:
        raise SystemExit('Run release.py to update: ' + ', '.join(p.name for p in changed))
    for path in changed:
        path.write_bytes(files[path])
    print('AR', files[ROOT / 'version.txt'].decode().strip(), 'updated', len(changed), 'files')
