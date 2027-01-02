const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Runs the actual inline Home controller using a minimal DOM and deterministic
// clock; no third-party dependencies or external navigation are required.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const src = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture() {
  const callbacks = new Map();
  let next = 0;
  const listeners = new Map();
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) {
        const classes = new Set(id.endsWith('View') && id !== 'homeView' ? ['hidden'] : []);
        elements.set(id, {
          value: '', textContent: '', selectionStart: 0, style: {}, scrollTop: 0,
          classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) },
          addEventListener(type, callback) { listeners.set(id + ':' + type, callback); },
          focus() {}, setSelectionRange() {}, closest() { return null; }
        });
      }
      return elements.get(id);
    },
    querySelectorAll: () => [],
    addEventListener(type, callback) { listeners.set('document:' + type, callback); }
  };
  const redirects = [];
  const window = { scrollTo() {}, addEventListener() {}, location: {
    set href(url) { redirects.push(url); }
  }};
  const context = vm.createContext({document, window,
    setTimeout(fn, ms) { const id = ++next; callbacks.set(id, {fn, ms}); return id; },
    clearTimeout(id) { callbacks.delete(id); }});
  vm.runInContext(src, context);
  function flush() {
    while (callbacks.size) {
      const [id, job] = [...callbacks].sort((a, b) => a[1].ms - b[1].ms)[0];
      callbacks.delete(id); job.fn();
    }
  }
  function handle(command) { context.handleCommand(command); }
  function key(target, key, extra = {}) {
    const event = { key, target: document.getElementById(target), defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; }, ...extra };
    listeners.get(target === 'commandInput' ? 'commandInput:keydown' : 'document:keydown')(event);
    return event;
  }
  return {handle, key, flush, redirects, element: id => document.getElementById(id)};
}

test('Killbox command still follows the existing route after loading', () => {
  const f = fixture(); f.handle('run killbox');
  assert.equal(f.element('runView').classList.contains('hidden'), false);
  assert.deepEqual(f.redirects, []);
  f.flush(); assert.deepEqual(f.redirects, ['https://albion-house.github.io/killbox/']);
});
test('Escape during the loading screen actually cancels the launch', () => {
  const f = fixture(); f.handle('run killbox'); f.key('runView', 'Escape');
  assert.equal(f.element('homeView').classList.contains('hidden'), false);
  f.flush(); assert.deepEqual(f.redirects, []);
});
test('returning Home and relaunching results in only one navigation', () => {
  const f = fixture(); f.handle('run killbox'); f.handle('home'); f.handle('run killbox'); f.flush();
  assert.deepEqual(f.redirects, ['https://albion-house.github.io/killbox/']);
});
test('IME composition does not submit the partial command', () => {
  const f = fixture(); f.element('commandInput').value = 'LABS';
  f.key('commandInput', 'Enter', { isComposing: true });
  assert.deepEqual(f.redirects, []);
  f.key('commandInput', 'Enter'); assert.deepEqual(f.redirects, ['./labs/']);
});
test('normal Home menu command routes and panel navigation stay intact', () => {
  const f = fixture(); f.handle('A'); assert.equal(f.element('aboutView').classList.contains('hidden'), false);
  f.handle('home'); f.handle('C'); assert.equal(f.element('contactView').classList.contains('hidden'), false);
  f.handle('home'); f.handle('?'); assert.equal(f.element('helpView').classList.contains('hidden'), false);
  f.handle('home'); f.handle('blog'); f.handle('winter commute'); f.handle('v');
  assert.deepEqual(f.redirects, ['./blog/', 'https://winter-commute.matadorian-gray.chatgpt.site', 'https://albion-house.github.io/venorn/']);
});

test('showcase commands open Bunny and Values Sorter without collisions', () => {
 const f=fixture(); f.handle('j'); f.handle('s'); f.handle('b');
 assert.deepEqual(f.redirects,['/bunnyjust/','https://values-sorter.matadorian-gray.chatgpt.site/','./blog/']);
});
