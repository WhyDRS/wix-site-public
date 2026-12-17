"""Unit tests for the static audit. Never requests the live site."""

import importlib.util
from pathlib import Path
import unittest

script = Path(__file__).resolve().parents[1] / "scripts" / "audit-public-site.py"
spec = importlib.util.spec_from_file_location("audit", script)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class MarkupTest(unittest.TestCase):
  def test_distinguishes_missing_alt_from_intentional_empty_alt(self):
    doc = audit.Markup()
    doc.feed("""<!doctype html><html lang="en"><head><title>WhyDRS
    &amp; News</title><link rel="canonical" href="https://www.whydrs.org">
    <meta name="description" content="Sample"><script src="/a.js"></script>
    <script>const example = '<img src="hidden">';</script></head>
    <main role="main"><h1>News</h1><img alt="Photo"><img alt=""><img></main></html>""")
    self.assertEqual(doc.metrics(), {
      "title": "WhyDRS & News", "lang": "en", "description_present": True,
      "canonical": "https://www.whydrs.org", "h1_elements": 1,
      "main_landmark_elements": 1, "img_elements": 3,
      "img_missing_alt_attribute": 1, "img_empty_alt_attribute": 1, "scripts_with_src": 1,
    })

  def test_does_not_assume_metadata_from_an_empty_document(self):
    doc = audit.Markup()
    doc.feed('<meta name="description" content=""><div role="main"></div>')
    self.assertFalse(doc.metrics()["description_present"])
    self.assertIsNone(doc.metrics()["canonical"])
    self.assertEqual(doc.metrics()["main_landmark_elements"], 1)
