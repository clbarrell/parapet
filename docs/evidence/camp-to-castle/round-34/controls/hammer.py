"""Capture the ordinary hammer, quote and build-gating controls in Chromium."""

import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import re
import sys

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
OUTPUT = Path(__file__).resolve().parent
BASE_URL = 'http://127.0.0.1:'
CATEGORIES = {
    'camp': ('cottage', 'rough', 'hall', 'yard', 'stores'),
    'timber': ('fence', 'palisade', 'gate', 'lookout', 'hold'),
    'military': ('guard-tent', 'garrison', 'barracks', 'range', 'stable'),
    'stone': ('mason', 'stonewall', 'stonegate', 'tower', 'shell', 'ready'),
}
SIZES = {'desktop': (1280, 720), 'portrait': (390, 844), 'landscape': (844, 390)}


def save(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


class Hammer:
    def __init__(self, page, profile, folder, frames=None):
        self.page = page
        self.profile = profile
        self.folder = folder
        self.frames = frames
        self.touch = profile != 'desktop'
        self.menu = page.locator('#alder-build-menu')
        self.button = page.locator('[data-build]')
        self.quote = page.locator('[data-pin="quote"]')
        self.touch_action = page.locator('[data-build-action]')
        self.confirm = page.locator('[data-pin="confirm"]')
        self.cancel = page.get_by_role('button', name='Cancel', exact=True)
        self.watch = page.locator('[data-watch]')
        self.phase = page.locator('[data-phase]')
        self.tooltip = page.locator('[role="tooltip"], .alder-build-tooltip').filter(visible=True)
        self.records = {}

    def build(self):
        if not self.menu.is_visible():
            self.click(self.button)
        expect(self.menu).to_be_visible()

    def tile(self, key):
        return self.page.locator(f'[data-build-project="{key}"]')

    def category(self, key):
        self.build()
        self.click(self.page.locator(f'[data-build-category="{key}"]'))

    def click(self, locator):
        if self.touch:
            locator.tap(timeout=6000)
        else:
            locator.click(timeout=6000)

    def at_tile(self, key, action):
        tile = self.tile(key)
        tile.scroll_into_view_if_needed()
        box = tile.bounding_box()
        assert box, key
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        if self.touch:
            self.page.touchscreen.tap(x, y)
        elif action == 'inspect':
            self.page.mouse.move(x, y)
        else:
            self.page.mouse.click(x, y)

    def screenshot(self, name):
        if self.frames is None or name in self.frames:
            self.page.screenshot(path=self.folder / f'{name}.jpg', quality=83, timeout=15000)

    def gold(self):
        return int(self.page.locator('[data-gold] b').inner_text())

    def inspect(self, key):
        tile = self.tile(key)
        record = tile.evaluate(r'''tile => {
          const ids = (tile.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
          return {
            text: tile.innerText,
            label: tile.getAttribute('aria-label'),
            title: tile.title,
            disabled: tile.disabled || tile.getAttribute('aria-disabled') === 'true',
            focus: tile === document.activeElement,
            description: ids.map(id => document.getElementById(id)?.innerText || '').join('\n'),
            image: [...tile.querySelectorAll('img')].map(img => ({
              url: img.getAttribute('src'), loaded: img.complete && img.naturalWidth > 0,
              width: img.naturalWidth, height: img.naturalHeight,
            })),
            background: [tile, ...tile.querySelectorAll('*')].flatMap(el => {
              return [null, '::before', '::after'].map(pseudo => getComputedStyle(el, pseudo));
            }).filter(style => style.backgroundImage.includes('url(')).map(style => ({
              image: style.backgroundImage, position: style.backgroundPosition, size: style.backgroundSize,
            })),
          };
        }''')
        tooltips = self.tooltip.evaluate_all('''tips => tips.map(tip => {
          const rect = tip.getBoundingClientRect();
          return {
            text: tip.innerText,
            rect: [rect.x, rect.y, rect.width, rect.height].map(Math.round),
            fits: rect.left >= -1 && rect.top >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
          };
        })''')
        return {**record, 'tooltip': tooltips,
                'quote': self.quote.inner_text() if self.quote.is_visible() else '',
                'gold': self.gold()}

    def inventory(self):
        inventory = {}
        for category, expected in CATEGORIES.items():
            self.category(category)
            tiles = self.page.locator('[data-build-project]')
            found = tiles.evaluate_all('els => els.map(el => el.getAttribute("data-build-project"))')
            assert tuple(found) == expected, (category, found)
            inventory[category] = {}
            for key in found:
                display = self.tile(key).evaluate('''tile => {
                  const b = tile.getBoundingClientRect();
                  const lr = tile.querySelector('.alder-project-name')?.getBoundingClientRect();
                  const within = r => r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
                  const ancestors = [];
                  for (let parent = tile.parentElement; parent; parent = parent.parentElement) {
                    const style = getComputedStyle(parent);
                    const r = parent.getBoundingClientRect();
                    if (/(hidden|clip|auto|scroll)/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight + 1)
                      ancestors.push({element: parent.id || parent.className, axis: 'y', clipped: b.top < r.top - 1 || b.bottom > r.bottom + 1});
                    if (/(hidden|clip|auto|scroll)/.test(style.overflowX) && parent.scrollWidth > parent.clientWidth + 1)
                      ancestors.push({element: parent.id || parent.className, axis: 'x', clipped: b.left < r.left - 1 || b.right > r.right + 1});
                  }
                  const label = tile.querySelector('.alder-project-name');
                  return {
                    visible: b.width > 0 && b.height > 0 && within(b),
                    label_visible: !lr || within(lr),
                    label_width: label && label.clientWidth,
                    label_scroll_width: label && label.scrollWidth,
                    label_height: label && label.clientHeight,
                    label_scroll_height: label && label.scrollHeight,
                    rect: [b.x, b.y, b.width, b.height].map(v => Math.round(v)),
                    ancestors,
                  };
                }''')
                inventory[category][key] = {**self.inspect(key), **display}
            self.screenshot(f'catalogue-{category}')
        self.records['inventory'] = inventory

    def clear_quote(self):
        if self.cancel.is_visible():
            self.click(self.cancel)
        elif self.quote.is_visible():
            self.page.keyboard.press('Escape')
        expect(self.quote).to_be_hidden()
        self.category('camp')

    def open_quote(self, key):
        self.at_tile(key, 'click')
        if self.touch:
            action = self.touch_action.inner_text() if self.touch_action.is_visible() else ''
            self.records.setdefault('first-taps', []).append({
                'tile': key, 'quote': self.quote.is_visible(), 'gold': self.gold(), 'action': action,
            })
            if action:
                self.click(self.touch_action)
        expect(self.quote).to_be_visible()

    def lock_trial(self, key, label):
        self.at_tile(key, 'inspect')
        state = self.inspect(key)
        self.screenshot(label)
        price = self.gold()
        self.at_tile(key, 'click')
        expect(self.quote).to_be_hidden()
        assert self.gold() == price, (key, price, self.gold())
        assert state['disabled'], state
        self.records[label] = state

    def keyboard(self):
        self.page.mouse.move(4, 4)
        for _ in range(24):
            self.page.keyboard.press('Tab')
            if self.tile('cottage').evaluate('tile => tile === document.activeElement'):
                break
        state = self.inspect('cottage')
        assert state['focus'], state
        self.screenshot('keyboard-cottage')
        self.records['keyboard-cottage'] = state

    def run(self):
        self.folder.mkdir(exist_ok=True, parents=True)
        expect(self.page.locator('[data-gold] b')).to_have_text('4')
        self.build()
        if not self.touch:
            self.page.mouse.move(4, 4)
        self.screenshot('01-camp')
        self.at_tile('cottage', 'inspect')
        self.records['02-cottage'] = self.inspect('cottage') if self.tile('cottage').is_visible() else {
            'quote': self.quote.inner_text() if self.quote.is_visible() else '', 'gold': self.gold(),
            'hud': self.page.locator('main').inner_text(),
        }
        self.screenshot('02-cottage')
        self.clear_quote()
        self.lock_trial('hall', '03-prerequisite')
        self.inventory()
        self.category('camp')
        self.open_quote('rough')
        assert 'Rough hall · 2 gold' in self.quote.inner_text(), self.quote.inner_text()
        self.screenshot('06-quote')
        self.clear_quote()
        assert self.gold() == 4
        self.records['declined-rough-hall'] = {'gold': self.gold(), 'rough': self.inspect('rough')}
        self.open_quote('rough')
        self.click(self.confirm)
        expect(self.page.locator('[data-gold] b')).to_have_text('2')
        self.page.wait_for_timeout(700)
        self.category('camp')
        self.lock_trial('cottage', '04-unaffordable')
        self.lock_trial('rough', '05-owned')
        hall = self.inspect('hall')
        assert not hall['disabled'], hall
        self.records['confirmed-rough-hall'] = {'gold': self.gold(), 'timber_hall_now_enabled': hall}
        if not self.touch:
            self.keyboard()
        if self.profile != 'landscape':
            self.check_night()

    def props(self):
        return {
            'phase': self.phase.inner_text(timeout=4000),
            'hammer': self.button.is_visible(),
            'hammer_dom_count': self.button.count(),
            'menu': self.menu.is_visible(),
            'menu_dom_count': self.menu.count(),
            'tooltip': self.tooltip.is_visible(),
            'tooltip_dom_count': self.page.locator('[role="tooltip"], .alder-build-tooltip').count(),
        }

    def check_night(self):
        self.category('camp')
        self.at_tile('cottage', 'inspect')
        self.records['before-night'] = self.props()
        expect(self.button).to_be_visible()
        expect(self.menu).to_be_visible()
        self.click(self.watch)
        expect(self.phase).to_have_text(re.compile('On watch 1'))
        before = self.props()
        self.page.keyboard.press('b')
        during = self.props()
        self.screenshot('phase-night')
        self.records['night'] = {'immediate': before, 'after_b': during}
        expect(self.phase).to_have_text(re.compile(r'Dawn\s*·\s*1'), timeout=30_000)
        self.records['dawn-closed'] = self.props()
        self.build()
        self.records['dawn'] = self.props()
        self.screenshot('phase-dawn')


def load_campaign():
    replay = OUTPUT.parents[1] / 'round-27' / 'campaign.py'
    spec = spec_from_file_location('paid_campaign', replay)
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def siege(page, alias, url, output, selected_frames):
    folder = output / f'{alias}-first-light'
    folder.mkdir(exist_ok=True, parents=True)
    frames = output / 'blind' / alias / 'desktop'
    frames.mkdir(exist_ok=True, parents=True)
    paid = load_campaign()
    origin = datetime.now(timezone.utc)
    page.clock.install(time=origin)
    page.goto(url)
    page.clock.pause_at(origin + timedelta(seconds=8))
    page.evaluate('''() => {
      window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
      window.cancelAnimationFrame = id => clearTimeout(id);
    }''')
    page.wait_for_load_state('networkidle', timeout=25_000)
    expect(page.locator('[data-gold] b')).to_have_text('4')
    campaign = paid.Campaign(page, folder, 'castle')
    campaign.photos.clear()
    campaign.advance(1800)
    campaign.opening()
    attackers = campaign.preparation(7)
    assert attackers == 8
    hammer = Hammer(page, 'desktop', frames, selected_frames)
    hammer.category('camp')
    hammer.at_tile('cottage', 'inspect')
    hammer.records['first-light'] = hammer.props()
    hammer.screenshot('phase-first-light')
    expect(campaign.watch).to_have_text('Begin siege · 8 attackers')
    campaign.watch.click()
    expect(campaign.phase).to_have_text(re.compile('Day 7 · 8/8 attackers'))
    immediate = hammer.props()
    page.keyboard.press('b')
    hammer.records['siege'] = {'immediate': immediate, 'after_b': hammer.props()}
    hammer.screenshot('phase-active-siege')
    save(folder / 'phases.json', hammer.records)


def run(port, alias, profiles, phases, output, frames):
    url = f'{BASE_URL}{port}/'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        for profile in profiles:
            width, height = SIZES[profile]
            mobile = profile != 'desktop'
            page = browser.new_page(viewport={'width': width, 'height': height},
                                    is_mobile=mobile, has_touch=mobile)
            page.set_default_timeout(6500)
            log = {'url': url, 'viewport': [width,height], 'touch': mobile, 'errors': [], 'assets': []}
            page.on('response', lambda response: log['assets'].append(
                {'url': response.url, 'status': response.status, 'type': response.request.resource_type})
                if response.request.resource_type == 'image' or response.status >= 400 else None)
            page.on('requestfailed', lambda request: log['errors'].append(
                {'url': request.url, 'error': request.failure}))
            page.on('pageerror', lambda error: log['errors'].append(str(error)))
            page.on('console', lambda message: log['errors'].append(
                {'url': message.location.get('url'), 'message': message.text})
                if message.type == 'error' or 'fallback art' in message.text.lower() else None)
            page.goto(url, wait_until='networkidle')
            expect(page.locator('canvas')).to_be_visible()
            page.wait_for_timeout(1200)
            log['bundle'] = page.locator('script[type="module"][src]').first.get_attribute('src')
            hammer = Hammer(page, profile, output / 'blind' / alias / profile, frames)
            try:
                hammer.run()
            finally:
                log['checks'] = hammer.records
                save(output / f'{alias}-{profile}.json', log)
            page.close()
        if phases:
            page = browser.new_page(viewport={'width': 1280, 'height': 720})
            siege(page, alias, url, output, frames)
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, required=True)
    parser.add_argument('--alias', choices=['A', 'B'], required=True)
    parser.add_argument('--profiles', nargs='*', default=list(SIZES), choices=list(SIZES))
    parser.add_argument('--first-light', action='store_true')
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--frames', nargs='+')
    args = parser.parse_args()
    run(args.port, args.alias, args.profiles, args.first_light, args.output, args.frames)
