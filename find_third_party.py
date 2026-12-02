#!/usr/bin/env python3
"""List the third-party libraries and files your tools load, so you can check their licenses.

Usage (run from the repo root):
    python3 scripts/find_third_party.py

It looks for <script src>, <link href>, import ... from, importScripts and CDN URLs,
and prints each unique address with the files that use it.
"""
import os
import re
import sys
from collections import defaultdict

EXTS = {".html", ".htm", ".js", ".mjs", ".css"}
SKIP = {".git", "node_modules"}
PATTERNS = [
    re.compile(r"""<script[^>]+src=["']([^"']+)["']""", re.I),
    re.compile(r"""<link[^>]+href=["']([^"']+\.(?:css|js|mjs))["']""", re.I),
    re.compile(r"""from\s+["']([^"']+)["']"""),
    re.compile(r"""import\(\s*["']([^"']+)["']\s*\)"""),
    re.compile(r"""importScripts\(\s*["']([^"']+)["']"""),
    re.compile(r"""["'](https?://[^"'\s)]+\.(?:js|mjs|css|glb|gltf|obj|stl|fbx|hdr|exr|wasm|woff2?))["']""", re.I),
]
OWN = ("wondermayank.in",)


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    found = defaultdict(set)
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in SKIP]
        for name in fn:
            if os.path.splitext(name.lower())[1] not in EXTS:
                continue
            p = os.path.join(dp, name)
            try:
                text = open(p, encoding="utf-8", errors="ignore").read()
            except OSError:
                continue
            for pat in PATTERNS:
                for m in pat.finditer(text):
                    ref = m.group(1)
                    if ref.startswith(("#", "data:", "mailto:", "javascript:")):
                        continue
                    if any(o in ref for o in OWN) or "fonts.googleapis.com" in ref or "fonts.gstatic.com" in ref:
                        continue
                    found[ref].add(os.path.relpath(p, root))
    if not found:
        print("No third-party libraries found.")
        return 0
    print("Third-party references (check the license of each one):\n")
    for ref in sorted(found):
        files = sorted(found[ref])
        more = " (+%d more)" % (len(files) - 3) if len(files) > 3 else ""
        print("- %s\n    used in: %s%s" % (ref, ", ".join(files[:3]), more))
    print("\n%d unique reference(s). Add each one to NOTICE with its license." % len(found))
    return 0


if __name__ == "__main__":
    sys.exit(main())
