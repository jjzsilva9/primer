#!/usr/bin/env python3
"""Print the table of contents of PDFs in sources/ (or given paths).

Used by the build-pathway skill to split textbooks into courses and modules.
Uses the PDF's outline/bookmarks via pypdf when present; otherwise prints the
text of the first pages (where printed contents usually live) via pdftotext.

    npm run sources:toc                  # every PDF in sources/
    python3 scripts/pdf-toc.py book.pdf  # specific files
    python3 scripts/pdf-toc.py --pages 20 book.pdf

Install pypdf with:  pip install pypdf   (add --break-system-packages if needed)
"""
import shutil
import subprocess
import sys
from pathlib import Path

args = sys.argv[1:]
pages = 15
if "--pages" in args:
    i = args.index("--pages")
    pages = int(args[i + 1])
    del args[i : i + 2]

root = Path(__file__).resolve().parent.parent
files = [Path(a) for a in args] or sorted((root / "sources").rglob("*.pdf"))
if not files:
    print("No PDFs found. Put source PDFs in sources/ (git-ignored) or pass paths.")
    sys.exit(0)


def outline(path):
    try:
        from pypdf import PdfReader
    except ImportError:
        return None
    reader = PdfReader(str(path))
    lines = []

    def walk(items, depth):
        for it in items:
            if isinstance(it, list):
                walk(it, depth + 1)
            else:
                try:
                    page = reader.get_destination_page_number(it) + 1
                except Exception:  # noqa: BLE001
                    page = "?"
                lines.append(f"{'  ' * depth}- {it.title}  (p. {page})")

    try:
        walk(reader.outline, 0)
    except Exception:  # noqa: BLE001
        return None
    return lines, len(reader.pages)


for f in files:
    print(f"\n=== {f.name} ===")
    res = outline(f)
    if res and res[0]:
        lines, n = res
        print(f"{n} pages; outline ({len(lines)} entries):")
        print("\n".join(lines))
        continue
    if shutil.which("pdftotext"):
        print(f"(no outline found — text of the first {pages} pages follows)")
        out = subprocess.run(["pdftotext", "-layout", "-f", "1", "-l", str(pages), str(f), "-"], capture_output=True, text=True)
        print(out.stdout)
    else:
        print("(no outline found and pdftotext is not installed — open the contents pages manually)")
