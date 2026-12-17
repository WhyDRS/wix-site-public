# WhyDRS public site audit baseline

Measured December 17, 2026 (UTC). This is an HTML-only baseline of three
public routes, not a substitute for a rendered accessibility review or
mobile/desktop performance scores. No changes were made to the live site.

| Page | HTTP status | HTML bytes | Time to response headers (one request) | H1 elements | Meta description |
| --- | ---: | ---: | ---: | ---: | --- |
| Homepage | 200 | 752,409 | 3,260 ms | 4 | Present |
| Information packet | 200 | 600,098 | 3,257 ms | 0 | Missing |
| Contact Investor Relations | 200 | 714,173 | 3,072 ms | 0 | Present |

Each sampled response had an English language tag, a canonical URL, a title,
one main landmark, and eleven script elements with a source URL. All returned
`img` elements included an alt attribute. The check does not judge alt-text
quality, detect inaccessible JavaScript-rendered elements, or measure bytes
downloaded by the browser. Response-header times include network/TLS setup
from the audit location and are not Core Web Vitals.

## Priorities

1. Set a useful meta description for the information-packet page in Wix.
   Verify that the description and a direct PDF link are in the rendered page.
2. Check the visible heading hierarchy on all three pages with a keyboard and
   a screen reader. The raw homepage has multiple H1 elements; the two
   internal routes have none. Keep a clear page title and use lower levels for
   subsections without using heading semantics for styling.
3. Measure rendered mobile and desktop performance with Lighthouse. Start with
   the homepage, then review app scripts and widget costs on the packet and IR
   routes. Decide whether to defer or remove a script only after identifying
   what it does. Do not compare the single-request timings above with
   Lighthouse's LCP or with CrUX field data.

Run `python3 scripts/audit-public-site.py` from the repository root to repeat
the HTML checks. Run `python3 -m unittest discover -s tests -p
test_audit_public_site.py` for offline parser tests. The PageSpeed API did not
return usable benchmark data during this capture. For the next rendered pass,
use [PageSpeed Insights](https://pagespeed.web.dev/) in both modes and record
the date, URL, Lighthouse version, scores, and LCP/CLS/INP where available.
