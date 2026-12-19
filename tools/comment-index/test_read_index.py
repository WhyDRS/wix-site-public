import unittest
from read_index import parse_index, official_url

HEAD = "<h2><strong>Recent Commission Proposals or Requests for Comment</strong></h2>"
NEXT = "<h2>Self-Regulatory Organization Filings</h2>"
LINK = '<a href="/comments/s7-2026-17/example">Submit a Comment</a>'


class CommentIndexTest(unittest.TestCase):
    def test_extracts_only_expected_section_and_preserves_deadline_language(self):
        entry = '<h3><em>Example &amp; Rule</em></h3><p><strong>Comments Due:</strong> '
        one = entry + 'July 27, 2026</p>' + LINK
        two = entry + '60 Days After Publication in the Federal Register</p>' + LINK
        result = parse_index(one + HEAD + one + two + NEXT + one)
        self.assertFalse(result["openStatusVerified"])
        self.assertEqual([e["deadlineText"] for e in result["entries"]],
                         ["July 27, 2026", "60 Days After Publication in the Federal Register"])
        self.assertEqual(result["entries"][0]["title"], "Example & Rule")
        self.assertEqual(result["entries"][0]["links"][0]["url"], "https://www.sec.gov/comments/s7-2026-17/example")

    def test_preserves_no_closing_date_and_rejects_external_links(self):
        row = '<h3>A rule</h3><p>Comments Due: No Closing Date</p>'
        result = parse_index(HEAD + row + LINK + '<a href="https://example.com/">Other</a>' + NEXT)
        self.assertEqual(result["entries"][0]["deadlineText"], "No Closing Date")
        self.assertEqual(len(result["entries"][0]["links"]), 1)
        for url in ["https://www.sec.gov.example.com/", "http://www.sec.gov/", "javascript:alert(1)", "https://x@www.sec.gov/"]:
            self.assertIsNone(official_url(url))

    def test_fails_closed_on_changed_or_incomplete_markup(self):
        for page in [NEXT + LINK, HEAD + "<h3>Unconfirmed</h3>" + LINK + NEXT]:
            with self.assertRaises(ValueError):
                parse_index(page)
