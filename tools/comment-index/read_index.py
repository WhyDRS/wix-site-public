"""Preview entries from a saved copy of the Commission's public-comment index."""
import argparse
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

SOURCE = "https://www.sec.gov/rules-regulations/submit-public-comments"
HEADING = "recent commission proposals or requests for comment"


def official_url(value):
    if not value or any(c.isspace() or ord(c) < 32 or c == "\\" for c in value):
        return None
    try:
        url = urljoin(SOURCE, value)
        parts = urlsplit(url)
    except ValueError:
        return None
    return url if parts.scheme == "https" and parts.netloc in {"www.sec.gov", "sec.gov"} else None


class IndexParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.state = "before"
        self.capture = None
        self.pending = None
        self.rows = []

    def handle_starttag(self, tag, attrs):
        if tag == "h2" or (self.state == "inside" and tag in {"h3", "p", "a"}):
            self.capture = (tag, dict(attrs).get("href"), [])

    def handle_data(self, data):
        if self.capture:
            self.capture[2].append(data)

    def handle_endtag(self, tag):
        if not self.capture or self.capture[0] != tag:
            return
        _, href, text = self.capture
        self.capture = None
        label = " ".join("".join(text).split())
        if tag == "h2":
            if self.state == "inside":
                self.state = "after"
            elif self.state == "before" and label.casefold() == HEADING:
                self.state = "inside"
            return
        if self.state != "inside":
            return
        if tag == "h3":
            self.pending = {"title": label, "deadlineText": None, "links": []}
            self.rows.append(self.pending)
        elif self.pending and tag == "p" and label.casefold().startswith("comments due:"):
            self.pending["deadlineText"] = label.split(":", 1)[1].strip()
        elif self.pending and tag == "a" and label:
            url = official_url(href)
            if url:
                link = {"label": label, "url": url}
                if link not in self.pending["links"]:
                    self.pending["links"].append(link)


def parse_index(html):
    parser = IndexParser()
    parser.feed(html)
    parser.close()
    if not parser.rows or parser.state == "before":
        raise ValueError("No proposal headings found in the expected Commission section.")
    entries = [row for row in parser.rows if row["title"] and row["deadlineText"] and row["links"]]
    if len(entries) != len(parser.rows):
        raise ValueError("The Commission section has a proposal missing its title, deadline text, or official links.")
    return {"schemaVersion": 1, "source": SOURCE, "openStatusVerified": False, "entries": entries}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("html", type=Path, help="Saved Commission HTML file")
    args = cli.parse_args()
    try:
        data = parse_index(args.html.read_text(encoding="utf-8"))
    except (OSError, ValueError) as err:
        cli.exit(1, f"{err}\n")
    print(json.dumps(data, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
