#!/usr/bin/env python3
"""Check checked-in pages and their same-origin linked assets; no network needed."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import unittest

ROOT = Path(__file__).resolve().parent.parent
BASE = 'https://albionhouse.games/'
ROUTES = ['/', '/labs/', '/radio/', '/blog/',
          '/blog/on-the-phone-with-a-computer/',
          '/blog/i-might-just-be-punch-drunk-on-the-power-of-it/']

class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in {'href', 'src', 'poster'} and value:
                self.refs.append((tag, value))

    handle_startendtag = handle_starttag


def resolve(path):
    target = ROOT / unquote(path).lstrip('/')
    if target.is_dir():
        return target / 'index.html'
    return target


class SiteSmokeTests(unittest.TestCase):
    def test_entry_pages_exist(self):
        for route in ROUTES:
            with self.subTest(route=route):
                self.assertTrue(resolve(route).is_file())

    def test_same_origin_references(self):
        count = 0
        for route in ROUTES:
            parser = References()
            parser.feed(resolve(route).read_text(encoding='utf-8'))
            page_url = urljoin(BASE, route)
            for tag, raw in parser.refs:
                uri = urlsplit(urljoin(page_url, raw))
                if uri.scheme not in ('http', 'https') or uri.hostname != 'albionhouse.games':
                    continue
                with self.subTest(page=route, tag=tag, resource=raw):
                    target = resolve(uri.path)
                    self.assertTrue(target.resolve().is_relative_to(ROOT), 'Reference escapes site root')
                    self.assertTrue(target.is_file(), f'Missing resource: {uri.path}')
                    count += 1
        self.assertGreater(count, 0, 'No references checked')
        print(f'{count} same-origin page, script, stylesheet and media references checked')


if __name__ == '__main__':
    unittest.main()
