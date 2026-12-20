"""Catch common authoring mistakes before delivery. Never execute the document."""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree


def check_css(css):
    if re.search(r"@import\b", css, re.I):
        raise ValueError("Embed styles instead of importing them.")
    for match in re.finditer(r"""\burl\(\s*['"]?([^)'"]*)""", css, re.I):
        if not match[1].strip().lower().startswith(("#", "data:")):
            raise ValueError("Embed CSS resources instead of linking them.")


class Document(HTMLParser):
    def handle_data(self, data):
        if self.cdata_elem == "style":
            check_css(data)

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key == "style" and value:
                check_css(value)
            if key in {"src", "href", "xlink:href", "action", "poster"} and value:
                if not value.startswith(("#", "data:")):
                    raise ValueError(f"Embed the {tag} resource instead of linking it.")
            if key.startswith("on"):
                raise ValueError("Attach events with addEventListener in a script.")
        if tag in {"iframe", "object", "embed", "base"}:
            raise ValueError(f"Replace {tag} with self-contained content.")


def check(path):
    text = path.read_text(encoding="utf-8-sig")
    if not text.strip():
        raise ValueError("Empty file.")
    svg = path.suffix.lower() == ".svg"
    if svg:
        root = ElementTree.fromstring(text)
        if root.tag != "{http://www.w3.org/2000/svg}svg":
            raise ValueError("Use the SVG namespace on the root svg element.")
        if "viewBox" not in root.attrib:
            raise ValueError("Set a viewBox for narrow screens.")
        if any(node.tag.split("}")[-1] == "script" for node in root.iter()):
            raise ValueError("Use HTML for interactive scripts.")
    elif path.suffix.lower() not in {".html", ".htm"}:
        raise ValueError("Expected HTML or SVG.")
    parser = Document()
    parser.feed(text)
    parser.close()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Usage: python3 check.py FILE [FILE ...]")
    for arg in sys.argv[1:]:
        try:
            check(Path(arg))
        except (ValueError, OSError, ElementTree.ParseError) as error:
            sys.exit(f"{arg}: {error}")
        print(f"{arg}: checked")
