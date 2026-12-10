---
name: code-reviewer
description: Review new user-facing pages and save one review per page in the repository's CodeReview.html. Use at the end of page implementation or when asked to review a page.
---

# Code Reviewer

## Review the page

1. Identify each new user-facing page from the task and available changes. Include routes and independently navigable views, such as a view opened by a URL hash. Shared components, assets, and generated build files do not require their own entries. For an explicit review, use the page or pages requested.
2. Read the relevant requirements, route or navigation entry, page source, and the components and data calls it depends on. Prioritize actionable defects in behavior, accessibility, responsiveness, and handling of loading, empty, and error states. Check server authorization and data handling where the page depends on them. Use the scope's requirement IDs when they help locate the expected behavior.
3. Run the project's available checks. In this workspace, run `npm run lint` and `npm run build` from `frontend/` and exercise the page in a browser when available. Record actual outcomes and identify any checks that could not run. A passing build alone does not establish that the page behaves as intended.
4. Report confirmed findings in severity order. For each finding, cite a repository-relative `path:line`, describe the affected user or flow, and recommend a concrete fix. If there are no findings, still record the page, coverage, and limitations. During a review-only task, leave the application code as supplied.

## Save the report

Prepare a temporary UTF-8 JSON file containing an array with one object per reviewed page. Give each page a stable `key`, preferably its route or hash such as `/#external-data`, with its source path as a fallback for a page without a route. Reuse that key for a re-review.

```json
[
  {
    "key": "/courses",
    "title": "Course Catalog",
    "summary": "Reviewed the catalog route and its course filters.",
    "findings": [
      {
        "severity": "P2",
        "title": "The empty state offers no way to clear filters",
        "location": "frontend/src/features/catalog/Catalog.jsx:42",
        "impact": "Users with no results must find and reset each filter manually.",
        "recommendation": "Add a Clear filters button to the empty state."
      }
    ],
    "checks": ["Lint passed.", "Keyboard navigation was not checked because no browser was available."]
  }
]
```

From the workspace root, run `python <skill-directory>/scripts/write_report.py <review.json>` with the actual paths. The writer creates or updates `CodeReview.html` in that directory. It replaces the entry for a re-reviewed page and retains the other entries. If the writer finds an existing report it does not manage, inspect it and add the new per-page entries while preserving the existing content. Verify the saved file contains each reviewed page and link to it in the final response.
