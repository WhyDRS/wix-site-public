#!/usr/bin/env python3
"""Read-only sampled HTML checks for the public WhyDRS site."""

from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
import re
import time
from urllib.request import Request, urlopen

ROOT = "https://www.whydrs.org"
PATHS = ("/", "/the-whydrs-information-packet", "/contact-investor-relations")
MAX_BYTES = 4_000_000


class Markup(HTMLParser):
  def __init__(self):
    super().__init__()
    self.meta_description = False
    self.canonical = None
    self.lang = None
    self.title = []
    self.in_title = False
    self.h1_count = 0
    self.main_count = 0
    self.image_count = 0
    self.missing_alt = 0
    self.blank_alt = 0
    self.script_with_src_count = 0

  def handle_starttag(self, tag, attrs):
    fields = dict(attrs)
    if tag == "html":
      self.lang = fields.get("lang")
    elif tag == "title":
      self.in_title = True
    elif tag == "meta" and fields.get("name", "").lower() == "description":
      self.meta_description = bool(fields.get("content", "").strip())
    elif tag == "link" and fields.get("rel", "").lower() == "canonical":
      self.canonical = fields.get("href")
    elif tag == "h1":
      self.h1_count += 1
    elif tag == "img":
      self.image_count += 1
      if "alt" not in fields:
        self.missing_alt += 1
      elif not (fields["alt"] or "").strip():
        self.blank_alt += 1
    elif tag == "script" and fields.get("src"):
      self.script_with_src_count += 1
    if tag == "main" or fields.get("role") == "main":
      self.main_count += 1

  def handle_endtag(self, tag):
    if tag == "title":
      self.in_title = False

  def handle_data(self, data):
    if self.in_title:
      self.title.append(data)

  def metrics(self):
    return {
      "title": re.sub(r"\s+", " ", "".join(self.title)).strip(),
      "lang": self.lang,
      "description_present": self.meta_description,
      "canonical": self.canonical,
      "h1_elements": self.h1_count,
      "main_landmark_elements": self.main_count,
      "img_elements": self.image_count,
      "img_missing_alt_attribute": self.missing_alt,
      "img_empty_alt_attribute": self.blank_alt,
      "scripts_with_src": self.script_with_src_count,
    }


def audit(path):
  started = time.monotonic()
  request = Request(ROOT + path, headers={"User-Agent": "Mozilla/5.0", "Accept": "text/html"})
  with urlopen(request, timeout=15) as reply:
    to_headers_ms = round((time.monotonic() - started) * 1000)
    data = reply.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
      raise ValueError("HTML response exceeds audit limit: " + path)
    markup = Markup()
    markup.feed(data.decode(reply.headers.get_content_charset("utf-8"), errors="replace"))
    return {
      "path": path,
      "url": reply.url,
      "status": reply.status,
      "html_bytes_uncompressed": len(data),
      "time_to_headers_ms": to_headers_ms,
      **markup.metrics(),
    }


if __name__ == "__main__":
  with ThreadPoolExecutor(max_workers=len(PATHS)) as executor:
    print(json.dumps(list(executor.map(audit, PATHS)), indent=2))
