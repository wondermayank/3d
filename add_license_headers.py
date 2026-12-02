#!/usr/bin/env python3
"""Add an SPDX license header to every tool file in this repo.

Usage (run from the repo root):
    python3 scripts/add_license_headers.py --dry-run   # show what would change
    python3 scripts/add_license_headers.py             # write the headers

Safe to run again: files that already have the header are skipped.
Third-party and minified files (lib/, vendor/, node_modules/, *.min.*) are skipped,
because they keep their own license.
"""
import argparse
import os
import re
import sys

HOLDER = "Copyright (c) 2026 Mayank Shrivastava (Wondermayank)"
SPDX = "SPDX-License-Identifier: MIT OR Apache-2.0"
SEE = "See LICENSE-MIT, LICENSE-APACHE and NOTICE in the repository root."
SKIP_DIRS = {".git", "node_modules", "lib", "libs", "vendor", "third_party", "third-party", "dist", "assets-vendor"}
EXTS = {".html", ".htm", ".js", ".mjs", ".css"}


def header_for(ext):
    if ext in (".html", ".htm"):
        return "<!--\n  %s\n  %s\n  %s\n-->\n" % (HOLDER, SPDX, SEE)
    return "/*!\n * %s\n * %s\n * %s\n */\n" % (HOLDER, SPDX, SEE)


def process(path, write):
    ext = os.path.splitext(path)[1].lower()
    with open(path, "r", encoding="utf-8", errors="surrogateescape", newline="") as f:
        text = f.read()
    if "SPDX-License-Identifier" in text[:1500]:
        return "skip (already has header)"
    nl = "\r\n" if "\r\n" in text[:2000] else "\n"
    hdr = header_for(ext).replace("\n", nl)
    if ext in (".html", ".htm"):
        # put the comment right after <!DOCTYPE ...> so the page keeps standards mode
        m = re.match(r"\ufeff?\s*<!doctype[^>]*>\s*", text, re.I)
        pos = m.end() if m else 0
        new = text[:pos] + hdr + text[pos:]
    else:
        # keep a leading shebang or "use strict" directive line first
        m = re.match(r"(#![^\r\n]*\r?\n)", text)
        pos = m.end() if m else 0
        new = text[:pos] + hdr + text[pos:]
    if write:
        with open(path, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
            f.write(new)
    return "added"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="only list what would change")
    ap.add_argument("root", nargs="?", default=".")
    args = ap.parse_args()
    added = skipped = 0
    for dp, dn, fn in os.walk(args.root):
        dn[:] = [d for d in dn if d.lower() not in SKIP_DIRS]
        for name in sorted(fn):
            low = name.lower()
            if os.path.splitext(low)[1] not in EXTS or ".min." in low:
                continue
            p = os.path.join(dp, name)
            res = process(p, write=not args.dry_run)
            if res == "added":
                added += 1
                print(("would add  " if args.dry_run else "added      ") + p)
            else:
                skipped += 1
    print("\n%s: %d file(s)%s, %d already ok" % ("Dry run" if args.dry_run else "Done", added, " would change" if args.dry_run else " updated", skipped))
    return 0


if __name__ == "__main__":
    sys.exit(main())
