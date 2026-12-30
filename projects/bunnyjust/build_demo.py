#!/usr/bin/env python3
"""Build a self-contained, fictional UI fixture. No external network or private assets."""
from pathlib import Path
import html, json, shutil, wave

ROOT = Path(__file__).resolve().parent
DIST = ROOT / 'dist'
DATA = json.loads((ROOT / 'fixtures/demo.json').read_text())
e = lambda value: html.escape(str(value), quote=True)
tracks = {t['id']:t for t in DATA['tracks']}
stories=DATA['stories']

def make_silence(path, seconds):
    # 8 kHz mono PCM silence, not a recording or a music composition.
    with wave.open(str(path),'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(8000)
        f.writeframes(b'\x00\x00' * 8000 * seconds)

def track(t):
    label={'voice':'Silent spoken-clip fixture','named':'Silent album chapter fixture','music':'Silent song fixture'}[t['kind']]
    start=f' data-start="{t["start"]}"' if 'start' in t else ''
    return f'''<div class="track-group"><button class="track local {'voice' if t['kind']=='voice' else 'music'} {e(t['kind'])}" type="button" data-track="{e(t['id'])}" data-title="{e(t['title'])}" data-kind="{e(t['kind'])}"{start} aria-label="Play {e(t['title'])}"><span class="track-icon" aria-hidden="true">▶</span><span><strong>{e(t['title'])}</strong><small>{label}</small></span><span class="track-action" aria-hidden="true">Play</span></button></div>'''

def figure(image='placeholder', caption='Fictional placeholder illustration.'):
    return f'''<figure><button type="button" class="photo-link" data-photo="assets/{image}.svg" data-caption="{e(caption)}" data-source="" aria-label="Enlarge {e(caption)}"><img src="assets/{image}.svg" alt="{e(caption)}" width="480" height="360"><span class="zoom-badge" aria-hidden="true">+ View photo</span></button><figcaption>{e(caption)}</figcaption></figure>'''

def card(s):
    return f'''<a class="story-card" href="#{e(s['id'])}" data-search="{e(' '.join([s['title'],s['section'],s['era'],*s['body']]).lower())}"><img src="assets/placeholder.svg" width="480" height="360" alt=""><span><small>{e(s['era'])}</small><strong>{e(s['title'])}</strong></span><span class="card-mark" aria-hidden="true">›</span></a>'''

def story(s,i):
    previous=stories[i-1] if i else None; next_story=stories[i+1] if i+1<len(stories) else None
    part='Foreword' if s['section']=='Foreword' else f'Part {["","I","II"][int(s['chapter'].split('-')[-1])]}: {s['section']}'
    p=''.join('<p>'+e(x)+'</p>' for x in s['body'])
    clips=''.join(track(tracks[x]) for x in s['tracks'])
    listening=f'<section class="story-listen"><h3>Hear Avery</h3>{clips}</section>' if clips else ''
    map_card=figure('map-placeholder','Fictional locator diagram.') if s.get('map') else ''
    backlinks=f'<a class="secondary prev" href="#{previous["id"]}">Previous: {e(previous["title"])}</a>' if previous else '<a class="secondary" href="#home">Home</a>'
    nextlink=f'<a class="primary next" href="#{next_story["id"]}">Next: {e(next_story["title"])}</a>' if next_story else '<a class="primary" href="#listening">More listening</a>'
    return f'''<article class="view article" id="{e(s['id'])}" data-view="story" data-chapter="{e(s['chapter'])}"><header class="article-title"><p class="eyebrow">{e(s['era'])}</p><h2 tabindex="-1">{e(s['title'])}</h2><p class="progress-text">{e(part)} • Story {i+1} of {DATA['story_total']}</p></header><div class="article-grid">{figure()}<div class="article-copy">{p}{listening}</div></div>{map_card}<nav class="story-nav" aria-label="Previous and next stories">{backlinks}{nextlink}</nav></article>'''

def groups_markup():
    groups=[]
    for chapter in dict.fromkeys(s['chapter'] for s in stories):
        selected=[s for s in stories if s['chapter']==chapter]
        groups.append(f'<section class="index-group" data-group="{e(chapter)}"><h3>{e(selected[0]["section"])} <span>{len(selected)} stories</span></h3><div class="story-cards">{"".join(card(s) for s in selected)}</div></section>')
    return ''.join(groups)

def build():
    DIST.mkdir(exist_ok=True)
    (DIST/'assets').mkdir(exist_ok=True)
    (DIST/'audio').mkdir(exist_ok=True)
    shutil.copy2(ROOT/'ui/app.js',DIST/'app.js')
    shutil.copy2(ROOT/'ui/style.css',DIST/'style.css')
    shutil.copy2(ROOT/'assets/hifi-receiver.jpg', DIST/'assets/hifi-receiver.jpg')
    # Shapes only, generated locally.
    (DIST/'assets/placeholder.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><rect width="480" height="360" fill="#e8dbbc"/><circle cx="240" cy="115" r="58" fill="#123b86"/><path d="M102 315C102 225 155 178 240 178s138 47 138 137" fill="#ec713e"/><rect x="25" y="25" width="430" height="310" fill="none" stroke="#333" stroke-width="4"/><text x="240" y="345" text-anchor="middle" font-family="sans-serif" font-size="17" fill="#222">ILLUSTRATION PLACEHOLDER</text></svg>''')
    (DIST/'assets/map-placeholder.svg').write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><rect width="480" height="360" fill="#f7f1da"/><path d="M58 35L270 48 420 115 390 300 60 310Z" fill="#e2d4ab" stroke="#123b86" stroke-width="4"/><circle cx="260" cy="205" r="12" fill="#ec713e"/><text x="280" y="213" font-family="sans-serif" font-size="18">Example city</text><text x="24" y="345" font-family="sans-serif" font-size="17">FICTIONAL LOCATOR DIAGRAM</text></svg>''')
    make_silence(DIST/'audio/demo-album.wav',24)
    for t in DATA['tracks']:
        if t['kind']!='named':make_silence(DIST/f'audio/{t["id"]}.wav',t['duration'])
    name=e(DATA['display_name'])
    years=e(DATA['years'])
    # Same route, player, card, focus, dialog and search markup contract as the application.
    sections=''.join(story(s,i) for i,s in enumerate(stories))
    music=''.join(track(t) for t in DATA['tracks'] if t['kind']!='voice')
    speech=''.join(track(t) for t in DATA['tracks'] if t['kind']=='voice')
    p=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#123b86"><meta name="robots" content="noindex,nofollow"><title>{e(DATA['title'])} — fictional demo</title><link rel="stylesheet" href="style.css"><script src="app.js" defer></script></head><body><a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="header-wrap"><a class="wordmark" href="#home">{name} <span>{years}</span></a><button id="menu-toggle" class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-menu"><span class="menu-lines" aria-hidden="true"></span>Menu</button><nav id="site-menu" aria-label="Main navigation"><a href="#home" data-nav="home">Home</a><a href="#stories" data-nav="stories">All stories</a><a href="#gallery" data-nav="gallery">Example photos</a><a href="#listening" data-nav="listening">Media center</a><a href="#how-it-started" data-nav="foreword">Foreword</a><a href="#family-contact" data-nav="contact">Share a memory</a></nav></div></header>
<section class="player" aria-label="Archive hi-fi music player"><div class="player-inner"><div class="receiver"><div class="receiver-dial-shadow" aria-hidden="true"></div><div class="receiver-display"><div class="playing-meta"><strong id="now-title" aria-live="polite">Example performance A</strong><small id="now-source">Synthetic silence demonstration</small></div><span id="music-state" aria-hidden="true">READY</span></div><div class="hifi-face"><div class="hifi-power"><button id="hifi-toggle" type="button" role="switch" aria-checked="false" aria-label="Play Avery’s music"><span class="switch-plate" aria-hidden="true"><span class="switch-lever"></span><span class="pilot"></span></span><span id="power-label">Play Avery’s music</span><span id="power-state" class="sr-only">OFF</span></button></div><span class="receiver-badge" aria-hidden="true">STEREO · HI-FI</span></div></div><details class="playback-details"><summary>Track controls</summary><div class="playback-inner"><div class="track-controls"><button id="prev-track" type="button" aria-label="Previous song"><span class="receiver-knob" aria-hidden="true">◀</span><span>Previous</span></button><button id="next-track" type="button" aria-label="Next song"><span class="receiver-knob" aria-hidden="true">▶</span><span>Next</span></button><label class="volume-control" for="volume-level"><span>Volume</span><input id="volume-level" type="range" min="0" max="100" value="100" aria-label="Music volume"></label></div><div class="player-progress"><progress id="song-progress" value="0" max="100" hidden aria-label="Current track progress"></progress><input id="song-seek" type="range" min="0" max="100" value="0" step=".1" aria-label="Seek within current song"><span id="song-clock">0:00</span></div></div></details><audio id="demo-audio" preload="none" src="audio/demo-album.wav" aria-label="Synthetic silence fixture"></audio><p class="player-status" id="player-status" role="status"></p></div></section>
<aside id="mini-player" class="mini-player" aria-label="Music playing" aria-hidden="true" inert><div class="mini-inner"><span class="mini-lamp" aria-hidden="true"></span><div class="mini-track"><span class="sr-only">Now playing:</span><strong id="mini-title">Example performance A</strong></div><button id="mini-pause" type="button" tabindex="-1" aria-label="Pause Avery’s music"><span aria-hidden="true">Ⅱ</span><span>Pause</span></button></div></aside>
<main id="main"><section class="view home" id="home" data-view="home"><div class="hero"><div class="hero-img"><img src="assets/placeholder.svg" width="480" height="360" alt="Fictional illustration placeholder" fetchpriority="high"><span>Fictional demo illustration</span></div><div class="hero-copy"><p class="eyebrow">{name}</p><h1 tabindex="-1">{e(DATA['title'])}</h1><p class="home-subtitle">{e(DATA['subtitle'])}</p><p class="home-intro">{e(DATA['intro'])}</p><div class="hero-actions"><a class="primary" href="#how-it-started">Her Story</a></div></div></div></section>
<section class="view index" id="stories" data-view="index"><header class="view-heading"><p class="eyebrow">CHOOSE A STORY</p><h2 tabindex="-1">An example life, one story at a time.</h2><p>All content is fictional.</p><label for="search">Find a story</label><input type="search" id="search" placeholder="Example…"><p id="match-count" role="status">{len(stories)} stories</p><a href="#stories" id="clear-filter" class="text-link" hidden>Show all stories</a></header>{groups_markup()}</section>
{sections}
<section class="view gallery" id="gallery" data-view="gallery"><header class="view-heading"><p class="eyebrow">THE EXAMPLE ALBUM</p><h2 tabindex="-1">Through the years</h2><p>Generated shapes only, supplied for interface testing.</p></header><div class="gallery-select-wrap"><label for="gallery-select">Show photos</label><select id="gallery-select"><option value="0">All</option><option value="1">Illustrations</option></select></div><div class="gallery-filters" aria-label="Filter the gallery"><button type="button" data-gallery="0" class="gallery-filter" aria-pressed="true">All</button><button type="button" data-gallery="1" class="gallery-filter" aria-pressed="false">Illustrations</button></div><section class="gallery-section" data-gallery-section="1"><h3>Illustrations <small>2</small></h3><div class="gallery-grid">{figure()}{figure('map-placeholder','Fictional locator illustration.')}</div></section></section>
<section class="view collection" id="listening" data-view="listening"><header class="view-heading"><p class="eyebrow">THE EXAMPLE MEDIA CENTER</p><h2 tabindex="-1">Try the player</h2><p>Generated silence only. The progress and interruption controls are real.</p></header><section class="audio-section"><h3>Example performances</h3>{music}</section><section class="audio-section"><h3>Example voice clips</h3>{speech}</section></section></main>
<footer id="family-contact"><h2>Example archive</h2><p>No real family details are included.</p><details class="memory-note"><summary>Try the memory form (demo only)</summary><p>This form will never send email.</p><form id="memory-form"><label for="memory-text">What do you remember?</label><textarea id="memory-text" rows="4" required placeholder="Enter example text…"></textarea><button type="submit" id="email-memory">Try example form</button><p id="email-status" role="status"></p></form></details></footer>
<dialog id="photo-dialog" aria-labelledby="photo-caption"><div class="dialog-top"><a id="full-photo-link" href="" target="_blank" rel="noopener noreferrer">Open illustration separately</a><button type="button" id="photo-close" aria-label="Close enlarged photograph">Close ×</button></div><img id="photo-full" alt=""><p id="photo-caption"></p><a id="photo-source-link" class="text-link" href="" target="_blank" rel="noopener noreferrer" hidden>View source record</a></dialog><noscript><p>Enable JavaScript for player controls.</p></noscript></body></html>'''
    (DIST/'index.html').write_text(p)

if __name__=='__main__':
    build()
    print('Built fictional UI fixture at dist/index.html (generated silent WAVs, no family material).')
