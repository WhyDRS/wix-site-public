# Preview the Commission’s public-comment index

Save the HTML of the [Commission’s public-comment page](https://www.sec.gov/rules-regulations/submit-public-comments), then run the preview with Python 3 from the repository root:

```sh
python3 tools/comment-index/read_index.py comments.html
python3 -m unittest discover -s tools/comment-index
```

The output includes only the named **Recent Commission Proposals or Requests for Comment** section, the deadline text as shown, and HTTPS links on the Commission’s host. This is **not** a list of verified open comment periods. Past dates can stay in the index, relative deadlines require checking the underlying release and Federal Register publication, and other sections are deliberately omitted. Verify whether a comment period is open in the current notice before using a link.

This is an offline preview, not a feed, submission client, or replacement for the current Wix and Google Sheets templates. It does not send comments, populate an email address, infer a file number, or publish results. Update the Wix tool separately only after deciding how to review freshness, verify open periods, preserve template links, and fall back to the official page if the index format changes.
