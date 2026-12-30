import json, pathlib, re, subprocess, sys, unittest, wave
from html.parser import HTMLParser
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Scan(HTMLParser):
    def __init__(self): super().__init__(); self.ids=set(); self.tracks=set(); self.assets=set()
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if d.get('id'):
            assert d['id'] not in self.ids, f'duplicate id: {d["id"]}'
            self.ids.add(d['id'])
        if d.get('data-track'): self.tracks.add(d['data-track'])
        for attr in ('src','href','data-photo'):
            x=d.get(attr,'')
            if x and not x.startswith('#'):
                self.assets.add(x)
class DemoTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        subprocess.run([sys.executable,str(ROOT/'build_demo.py')],check=True)
        cls.html=(ROOT/'dist/index.html').read_text()
        cls.scan=Scan(); cls.scan.feed(cls.html)
        cls.data=json.loads((ROOT/'fixtures/demo.json').read_text())
    def test_local_assets(self):
        for a in self.scan.assets:
            self.assertNotRegex(a,r'[:]|^/')
            self.assertTrue((ROOT/'dist'/a).exists(),a)
    def test_required_controls(self):
        self.assertTrue({'home','stories','gallery','listening','main','demo-audio','now-title','now-source','player-status','hifi-toggle','power-state','power-label','menu-toggle','site-menu','song-progress','song-clock','prev-track','next-track','search','match-count','clear-filter','gallery-select','photo-dialog','photo-full','photo-caption','photo-close','full-photo-link','photo-source-link','family-contact','memory-form','memory-text','email-status'} <= self.scan.ids)
        self.assertTrue(all(s['id'] in self.scan.ids for s in self.data['stories']))
        self.assertEqual({t['id'] for t in self.data['tracks']},self.scan.tracks)
    def test_audio_silence(self):
        for f in sorted((ROOT/'dist/audio').glob('*.wav')):
            with wave.open(str(f),'rb') as a:
                self.assertEqual(a.getnchannels(),1); self.assertEqual(a.getsampwidth(),2)
                self.assertEqual(set(a.readframes(a.getnframes())),{0})
    def test_javascript_syntax(self):
        subprocess.run(['node','--check',str(ROOT/'ui/app.js')],check=True)
    def test_fixture_only(self):
        forbidden=(r'@gmail\.com',r'https?://(?!localhost)',r'\.mp3\b',r'vault-v',r'(?i:passcode|password)\s*[=:]\s*["\']')
        for f in (ROOT/'ui/app.js',ROOT/'ui/style.css',ROOT/'fixtures/demo.json',ROOT/'dist/index.html'):
            for x in forbidden: self.assertIsNone(re.search(x,f.read_text(),flags=re.I),f'{f.name}: {x}')
if __name__=='__main__': unittest.main()
