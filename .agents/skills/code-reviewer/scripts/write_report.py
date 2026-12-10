"""Save page review entries to CodeReview.html in the current directory."""

import argparse
from datetime import date
from html import escape
import json
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory


INSERTION_POINT = '<!-- code-reviewer:insert -->'
REPORT = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Code Review Report</title>
  <style>
    body {{ max-width: 52rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.6 system-ui, sans-serif; color: #1e293b; }}
    article {{ border-top: 1px solid #cbd5e1; padding: 1rem 0; }}
    code {{ overflow-wrap: anywhere; }}
  </style>
</head>
<body>
  <main>
    <h1>Code Review Report</h1>
{INSERTION_POINT}
  </main>
</body>
</html>
'''


def render_finding(finding):
    severity = escape(finding['severity'])
    title = escape(finding['title'])
    location = escape(finding['location'])
    impact = escape(finding['impact'])
    recommendation = escape(finding['recommendation'])
    return f'<li><strong>{severity} {title}</strong> (<code>{location}</code>)<p>{impact}</p><p>{recommendation}</p></li>'


def update_page(report, page):
    key = page['key'].strip()
    if not key:
        raise ValueError('Each review must have a page key.')

    encoded_key = key.encode('utf-8').hex()
    start = f'<!-- code-reviewer:page:{encoded_key} -->'
    end = f'<!-- /code-reviewer:page:{encoded_key} -->'
    findings = ''.join(map(render_finding, page['findings']))
    finding_markup = f'<ul>{findings}</ul>' if findings else '<p>No actionable findings in the reviewed scope.</p>'
    checks = ''.join(f'<li>{escape(check)}</li>' for check in page['checks'])
    check_markup = f'<ul>{checks}</ul>' if checks else '<p>No checks were recorded.</p>'
    review_date = date.today().isoformat()
    entry = f'''{start}
    <article id="page-{encoded_key}">
      <h2>{escape(page['title'])}</h2>
      <p><code>{escape(key)}</code> · <time datetime="{review_date}">{review_date}</time></p>
      <p>{escape(page['summary'])}</p>
      <h3>Findings</h3>
      {finding_markup}
      <h3>Checks and limitations</h3>
      {check_markup}
    </article>
{end}'''

    if start in report or end in report:
        section = re.compile(re.escape(start) + r'.*?' + re.escape(end), re.DOTALL)
        if report.count(start) != 1 or report.count(end) != 1 or not section.search(report):
            raise ValueError(f'The existing review entry for {key!r} has invalid markers.')
        return section.sub(lambda _: entry, report, count=1)
    return report.replace(INSERTION_POINT, f'{entry}\n{INSERTION_POINT}', 1)


def save_report(path, pages):
    if not isinstance(pages, list) or not pages:
        raise ValueError('Provide a non-empty JSON array of page reviews.')

    lock_path = path.with_suffix('.html.lock')
    with lock_path.open('x'):
        pass
    try:
        report = path.read_text(encoding='utf-8') if path.exists() else REPORT
        if report.count(INSERTION_POINT) != 1:
            raise ValueError('CodeReview.html has no unique insertion marker. Existing content was preserved.')
        for page in pages:
            report = update_page(report, page)

        with TemporaryDirectory(dir=path.parent, prefix='.code-review-') as temporary:
            temporary_path = Path(temporary) / path.name
            temporary_path.write_text(report, encoding='utf-8', newline='\n')
            os.replace(temporary_path, path)
    finally:
        lock_path.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reviews', type=Path, help='UTF-8 JSON file with an array of page reviews')
    options = parser.parse_args()
    path = Path('CodeReview.html').resolve()
    try:
        pages = json.loads(options.reviews.read_text(encoding='utf-8-sig'))
        save_report(path, pages)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        parser.exit(1, f'{error}\n')
    print(f'Saved {path}')


if __name__ == '__main__':
    main()
