# Albion House

Green monochrome portfolio and lab directory, inspired by the Apple IIe.
The current static site includes the Home command interface, About, Contact,
Labs, Radio, and Blog. GitHub Pages serves it at <https://albionhouse.games/>.
Independent apps retain their own repositories and controls.

## Local preview and checks

Serve from the repository root (assets use root-relative URLs):

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. Try the Home command input, menu shortcuts,
Labs links, and Escape to return from a subpage. The separate apps may need
network access; the smoke tests do not.

Run the dependency-free regression tests with Node.js 18+ and Python 3.9+:

```sh
node --test test/home-navigation.test.cjs
python3 test/site-smoke.py
```

These exercise the actual Home command controller and check the linked local
pages and assets, including blog media paths. Neither script deploys anything.
