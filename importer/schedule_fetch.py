"""Saves UH's public class search, one page at a time, for schedule.py to read.

    python3 importer/schedule_fetch.py          continues where it stopped
    python3 importer/schedule_fetch.py --fresh  asks for every page again, for new seat numbers

It asks for one page at a time with a pause in between, about 25 minutes for all of them.
"""
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

SITE = 'https://classbrowser.uh.edu/'
RAW = Path(__file__).parent / 'raw' / 'schedule'
PAUSE = 1.5
# UH's code for a semester and the parts of it. 2310 is Spring 2027, 2320 is Summer 2027.
SESSIONS = ['2310:1', '2310:2', '2310:3', '2310:4', '2310:5', '2310:6', '2320:MIN', '2320:1', '2320:2', '2320:3', '2320:4', '2320:5']


def page(session: str, number: int) -> str:
    file = RAW / f"{session.replace(':', '-')}-{number:04}.html"
    if file.exists():
        return file.read_text()
    query = urllib.parse.urlencode({'session': session, 'career': 'UGRD', 'page': number})
    request = urllib.request.Request(f'{SITE}?{query}', headers={'User-Agent': 'class schedule reader'})
    for wait in (10, 60, None):
        try:
            with urllib.request.urlopen(request, timeout=60) as answer:
                text = answer.read().decode()
            break
        except OSError:
            if wait is None:
                raise
            time.sleep(wait)
    time.sleep(PAUSE)
    file.write_text(text)
    return text


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    if '--fresh' in sys.argv:
        for file in RAW.glob('*.html'):
            file.unlink()
    for session in SESSIONS:
        first = page(session, 1)
        found = re.search(r'uh-count__num">([\d,]+)', first)
        total = int(found[1].replace(',', '')) if found else 0
        pages = -(-total // 10)
        print(session, total, 'classes', pages, 'pages', flush=True)
        for number in range(2, pages + 1):
            page(session, number)


if __name__ == '__main__':
    main()
