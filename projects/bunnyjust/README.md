# Family archive UI collaboration sandbox

This isolated source is a design and interaction sandbox, not the real family archive. The interface logic and jazz-era CSS are drawn from the current site and anonymized. The synthetic fixture uses the invented person Avery Example, generic text, geometric SVG placeholders, one newly generated generic radio-receiver faceplate, and locally generated silent WAV files. No actual family data, photographs, voice, music, protected content, passcode, encrypted media vault, production URL, deploy configuration, or credentials are included. The email form is inert.

## Run
Python 3 and Node.js are sufficient. No network or third-party dependencies needed.

```sh
python3 build_demo.py
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000/ in a phone-sized or desktop browser. Use Her Story to read the fictional foreword and chapters; the top name returns home. Open Track controls, start a silent album chapter, then choose a silent story clip to exercise the media controls. Stop that clip to return to the background track, or turn off background music during a clip to cancel the return. The hi-fi title, seek and volume controls apply to music. The full receiver stays in the document flow; scroll beyond it while music is playing to reveal the compact top Pause control. The compact control hides during story clips and after pausing. To run checks:

```sh
python3 -m unittest discover -s tests -v
node tests/player.test.js
```

## Structure and private-content interface
- `ui/style.css`: original responsive UI stylesheet with local-font fallbacks instead of copied font binaries.
- `ui/app.js`: reusable player, navigation, photo dialog, search/filter and UI logic. Real track metadata and recipient strings are substituted with synthetic fixture data.
- `fixtures/demo.json`: example content contract. The example displays four sample stories from a fictional 25-story archive, including Roman-numbered parts. Story records have a stable hash ID, title, section, chapter ID, era, body paragraphs, image placeholder identifier, optional map flag and zero or more track IDs. Tracks have a unique ID, display title, kind (`named`, `voice`, or `music`), and either a chapter start (seconds into the album) or an individual clip duration. Production uses independently authorized assets and a private editorial content source; never add those to this branch.
- `assets/hifi-receiver.jpg`: original generated generic receiver faceplate; no person, family material, reference photo, identifying text, or embedded EXIF data.
- `build_demo.py`: emits structural HTML with identical routing/card/gallery/player identifiers and attributes, synthetic SVG and silent WAV fixtures under ignored `dist/`.
- `tests/`: fixture integrity, no external assets, UI contract, structural privacy checks, and deterministic playback-state regressions.

## Contribution boundary
Work in this isolated branch and submit changes to the reusable UI source, fixture, or tests. Keep synthetic content in every committed file. Do not merge this sandbox into the live source as a deployment; an authorized owner reviews and ports changes to the protected family site, validates private asset mapping, and publishes privately. Never commit a production build, family JSON, source-links list, passwords, original media, encrypted media vault or deployment tooling. No actual data or secret is required to run the UI sandbox.
