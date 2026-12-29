#!/usr/bin/env python3
"""Run python3 ace/ar/_tools/release.py before publishing AR changes.

Stamp the static dependencies from the leaves up, then the HTML + version.txt.
No Node dependencies, changes to Pages configuration or client clock needed.
Use --check to verify a release without writing files.
"""
import argparse
import hashlib
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Quoted, relative URLs in our HTML, module imports, Worker URLs and fetch calls.
URL = re.compile(rb"""(?P<quote>["'])(?P<file>(?:\./)?[\w./-]+\.(?:js|css|mind|webp|svg|pdf))(?:\?v=[\w.-]+)?(?P=quote)""")
RELEASE = re.compile(rb'data-release="([a-f0-9]*)"')
SHORT = re.compile(rb'<bdi id="releaseVersion">[a-f0-9]*</bdi>')
TIME = re.compile(rb'<time id="releaseTime" datetime="([^"]*)">[^<]*</time>')
TAIPEI = timezone(timedelta(hours=8))


def digest(data):
    return hashlib.sha256(data).hexdigest()[:16].encode()


def release_info(html):
    # Exclude generated fields so rechecking a release never changes its date.
    for field in (RELEASE, SHORT, TIME):
        if len(field.findall(html)) != 1:
            raise ValueError(f'Missing or duplicate release field: {field.pattern!r}')
    previous = RELEASE.search(html)[1]
    timestamp = TIME.search(html)[1].decode()
    html = RELEASE.sub(b'data-release=""', html)
    html = SHORT.sub(b'<bdi id="releaseVersion"></bdi>', html)
    html = TIME.sub(b'<time id="releaseTime" datetime=""></time>', html)
    version = digest(html)
    if previous == version and timestamp:
        when = datetime.fromisoformat(timestamp)
        if when.tzinfo != TAIPEI:
            raise ValueError('Expected a release timestamp in Taiwan time')
    else:
        when = datetime.now(TAIPEI)
    html = RELEASE.sub(b'data-release="' + version + b'"', html)
    html = SHORT.sub(b'<bdi id="releaseVersion">' + version[:8] + b'</bdi>', html)
    stamp = f'<time id="releaseTime" datetime="{when.isoformat(timespec="seconds")}">{when:%Y/%m/%d %H:%M}</time>'
    return TIME.sub(stamp.encode(), html), version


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
            data, version = release_info(data)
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
