import type { GameContext, System } from '@/game/types';
import type { KeyValue } from '@/world/store';
import { alignFish, type Thread } from '@/world/journey';
import { canMake } from '@/world/company';
import type { CharacterPanel } from '../character-panel';
import { FieldNotes } from './field';
import { leaves, pageFor, today, action, escapeText } from './pages';
import './journal.css';

export class JournalSystem implements System {
  readonly id = 'journal';
  readonly field: FieldNotes;
  private readonly el = document.createElement('dialog');
  private readonly release: (() => void)[] = [];
  private page: Thread = 'tide';
  private offsets: [number, number] = [-2, 3];
  private fish = 0;
  private puzzle = false;
  private askedForHint = false;
  private nameTimer?: number;
  private drag?: { id: number; start: number; offset: number; step: number };
  constructor(
    private ctx: GameContext,
    kv: KeyValue | null,
    private panel: CharacterPanel,
    private canvas: HTMLCanvasElement,
    private pause: (on: boolean) => void,
  ) {
    this.field = new FieldNotes(ctx, kv, (page) => this.show(page));
    const el = this.el;
    el.className = 'tide-journal';
    el.setAttribute('aria-labelledby', 'tj-title');
    document.body.append(el);
    el.addEventListener(
      'scroll',
      (e) => {
        if ((e.target as HTMLElement)?.classList?.contains('tj-leaf')) this.checkEdge();
      },
      true,
    );
    const edge = new ResizeObserver(() => this.checkEdge());
    edge.observe(el);
    this.release.push(() => edge.disconnect());
    el.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest('button');
      if (btn?.dataset.page) {
        this.field.wind.reading = false;
        this.field.picking = undefined;
        this.page = btn.dataset.page as Thread;
        this.render('nav');
      } else if (btn?.dataset.act) this.perform(btn.dataset.act);
      else if (e.target === el) {
        const r = el.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          this.close();
      }
    });
    el.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.close();
    });
    el.addEventListener(
      'toggle',
      (e) => {
        const section = e.target;
        this.checkEdge();
        if (!(section instanceof HTMLDetailsElement) || !section.open || !el.contains(section)) return;
        if (section.dataset.realm) this.field.lastEcho = Number(section.dataset.realm);
        const summary = section.querySelector('summary');
        if (document.activeElement === summary && section.querySelector('.tj-banks,.tj-record'))
          summary?.scrollIntoView({ block: 'start' });
      },
      true,
    );
    el.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.code === 'Enter' || e.code === 'Space') && e.repeat) {
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyL' || e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) this.close();
        return;
      }
      const horizontal = e.code === 'ArrowLeft' || e.code === 'ArrowRight';
      if (e.code === 'PageDown' || e.code === 'PageUp' || e.code === 'Home' || e.code === 'End') {
        const leaf = el.querySelector('.tj-leaf')!;
        e.preventDefault();
        if (e.code === 'Home' || e.code === 'End') leaf.scrollTop = e.code === 'Home' ? 0 : leaf.scrollHeight;
        else leaf.scrollTop += (leaf.clientHeight - 50) * (e.code === 'PageUp' ? -1 : 1);
        return;
      }
      const vertical = e.code === 'ArrowUp' || e.code === 'ArrowDown';
      if (horizontal && this.page === 'light' && this.field.picking) {
        e.preventDefault();
        this.perform(e.code === 'ArrowLeft' ? 'previous-slip' : 'next-slip');
        return;
      }
      const road = (e.target as Element).closest('.tj-roads button, .tj-souvenirs button');
      if (road && (horizontal || vertical)) {
        e.preventDefault();
        const choices = Array.from(road.parentElement!.querySelectorAll<HTMLButtonElement>('button'));
        const index = choices.indexOf(road as HTMLButtonElement);
        const delta = e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1;
        choices[(index + delta + choices.length) % choices.length]?.focus();
        return;
      }
      const nav = (e.target as Element).closest('nav');
      if (e.code === 'Enter' && nav && (e.target as Element).closest('[aria-current="page"]')) {
        e.preventDefault();
        el.querySelector<HTMLButtonElement>('footer button')?.focus();
        return;
      }
      if (!horizontal && !vertical) return;
      if (vertical && !this.puzzle && (e.target as Element).closest('.tj-leaf')) return;
      e.preventDefault();
      const step = e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1;
      if (this.puzzle && !(nav && vertical)) {
        if (horizontal) this.fish = step === 1 ? 1 : 0;
        this.move(this.offsets[this.fish]! + (vertical ? step : 0));
      } else {
        const pages = leaves(this.field);
        this.field.picking = undefined;
        this.field.wind.reading = false;
        const current = pages.findIndex((item) => item.id === this.page);
        this.page = pages[(current + pages.length + step) % pages.length]!.id;
        this.render('nav');
      }
    });
    el.addEventListener('pointerdown', (e) => {
      const svg = (e.target as Element).closest('.tj-print');
      if (!svg || !this.puzzle || e.button !== 0) return;
      const rect = svg.getBoundingClientRect();
      this.fish = e.clientX < rect.left + rect.width / 2 ? 0 : 1;
      el.setPointerCapture(e.pointerId);
      this.drag = {
        id: e.pointerId,
        start: e.clientY,
        offset: this.offsets[this.fish]!,
        step: rect.height / 15,
      };
      this.move(this.drag.offset);
    });
    el.addEventListener('pointermove', (e) => {
      if (this.drag?.id === e.pointerId)
        this.move(this.drag.offset + Math.round((e.clientY - this.drag.start) / this.drag.step));
    });
    el.addEventListener('lostpointercapture', () => {
      this.drag = undefined;
    });
    this.release.push(
      ctx.events.on('player:hurt', () => this.close(false)),
      ctx.events.on('scene:entered', () => this.close(false)),
    );
  }
  private move(n: number) {
    const next = Math.max(-3, Math.min(3, n));
    if (next !== this.offsets[this.fish]) this.ctx.events.emit('journal:paper', { touch: 'slide' });
    this.offsets[this.fish] = next;
    this.el.dataset.fish = String(this.fish);
    for (const [i, name] of ['白鱼', '墨纹'].entries()) {
      const offset = this.offsets[i]!;
      const g = this.el.querySelector(i ? '[data-print="dark"]' : '[data-print="sun"]');
      g?.setAttribute(
        'transform',
        `translate(${i ? 541 : 19} ${104 + 14 * offset})` + (i ? ' scale(-1 1)' : ''),
      );
      const note = this.el.querySelectorAll('.tj-scales span')[i];
      const exact =
        name + ' · ' + (offset === 0 ? '平齐' : (offset < 0 ? '高' : '低') + Math.abs(offset) + ' 格');
      if (note) {
        note.textContent = this.askedForHint || offset === 0 ? exact : name;
        note.setAttribute('aria-label', exact);
      }
    }
    this.message(this.offsets.every((v) => v === 0) ? '水痕连起来了。按下拓纸看看。' : '');
    this.el.querySelector<HTMLButtonElement>('[data-act="align"]')?.focus({ preventScroll: true });
  }
  private message(line: string) {
    this.el.querySelector('.tj-message')!.textContent = line;
  }

  private perform(key: string) {
    const f = this.field,
      b = f.book;
    if (key === 'close') return this.close();
    if (key === 'flag') {
      if (!f.followFlag()) {
        this.render('main');
        this.message('那袋墨已经不在了。');
        return;
      }
      this.close();
      if (f.returning)
        this.ctx.events.emit('toast', {
          text: '再倒下一次，先前的墨就会散掉。',
          seconds: 4,
          defeat: 'followup',
        });
      return;
    }
    if (key.startsWith('person-')) {
      const i = Number(key.slice(7));
      if (f.company.people[i]) {
        f.company.reading = i;
        f.company.making = undefined;
        this.render('main');
      }
      return;
    }
    if (key === 'visit') {
      if (f.company.pin()) return this.close();
      return this.message('旧址一时找不到了，改日再访吧。');
    }
    if (key.startsWith('make-')) {
      const k = key.slice(5);
      if (canMake(f.book, k)) {
        f.company.making = k;
        this.render('main');
        this.el.querySelector('.tj-hint')?.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    if (key === 'leave' && f.company.making) {
      if (f.company.leave(f.company.making)) return this.close();
      return this.message('院子里有了变化，回到门前再看一眼。');
    }
    if (key === 'lotus') {
      const issue = f.foldLotus();
      if (issue) return this.message(issue);
      return this.close();
    }
    if (key === 'fish-new' && f.seekFish()) return this.close();
    if (key === 'wind-open' || key === 'wind-back') {
      f.wind.reading = key === 'wind-open';
      return this.render('main');
    }
    if (key === 'wind-fly') {
      const issue = f.wind.start();
      if (issue) return this.message(issue);
      return this.close();
    }
    if (key.startsWith('wind-read-')) {
      if (f.wind.turnTo(Number(key.slice(10)))) {
        this.render('main');
        this.el.querySelector<HTMLElement>('.tj-leaf')?.focus({ preventScroll: true });
      }
      return;
    }
    if (key.startsWith('ribbon-')) {
      const id = Number(key.slice(7));
      if (!f.wind.wear(id)) return;
      this.ctx.events.emit('journal:paper', { touch: 'knot' });
      const top = this.el.querySelector('.tj-leaf')?.scrollTop ?? 0;
      this.render('main');
      this.el.querySelector('.tj-leaf')?.scrollTo({ top });
      this.el.querySelector<HTMLButtonElement>('[data-act="' + key + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (key === 'see-spring') {
      this.page = 'spring';
      return this.render('main');
    }
    if (key === 'spring-village' || key === 'spring-wild' || key === 'spring-next') {
      if (f.spring.begin(key === 'spring-village' ? 'village' : key === 'spring-next' ? 'next' : 'wild'))
        return this.close();
      return this.message('已离开这个村子，可以去野外寻泉。');
    }
    if (key.startsWith('spring-view-')) {
      const well = key.slice('spring-view-'.length);
      if (!f.book.springs.some((n) => n.well === well)) return;
      f.spring.preview = well;
      this.render('main');
      const summary = this.el.querySelector<HTMLElement>('.tj-memories summary');
      summary?.focus({ preventScroll: true });
      summary?.scrollIntoView({ block: 'start' });
      return;
    }
    if (key.startsWith('spring-return-')) {
      if (f.spring.begin('return', key.slice(14))) return this.close();
      return this.message('要回到那片地方，才能循着泉记找路。');
    }
    if (key === 'dawn') {
      if (f.waitForMorning()) return this.close();
      return this.message('等天亮要在有炊烟的村井边。');
    }
    if (key === 'previous-slip' || key === 'next-slip') {
      f.turnEnclosure(key === 'previous-slip' ? -1 : 1);
      this.ctx.events.emit('journal:paper', { touch: 'turn' });
      this.render('main');
      return;
    }
    if (key === 'leave-slip') {
      f.picking = undefined;
      return this.render('main');
    }
    if (key === 'seal-slip' && f.picking) {
      if (f.carry(f.picking.kind, f.picking.index)) return this.close();
      return this.message('得在那盏灯下把信折好。');
    }
    if (key === 'carry-plain' || key === 'carry-fish' || key === 'carry-stone' || key === 'carry-knot') {
      const kind =
        key === 'carry-plain'
          ? 'plain'
          : key === 'carry-fish'
            ? 'fish'
            : key === 'carry-stone'
              ? 'stone'
              : 'knot';
      if (kind !== 'plain' && f.byLetter && f.enclosures(kind).length > 1) {
        f.picking = { kind, index: 0 };
        this.ctx.events.emit('journal:paper', { touch: 'turn' });
        return this.render('main');
      }
      if (f.carry(kind)) return this.close();
      return this.message('得在那盏灯下把信折好。');
    }
    if (key === 'deliver' || key === 'unfold' || key === 'pair') {
      if (!(key === 'deliver' ? f.deliver() : key === 'unfold' ? f.unfold() : f.pair())) {
        return this.message(key === 'deliver' ? '刚才的收信人已经走远。信还在。' : '得回到原来的灯下。');
      }
      this.render('main');
      return;
    }
    if (key === 'older' || key === 'newer') {
      const n = b.stones.length;
      if (n < 2) return;
      const index = b.stones.findIndex((s) => s.id === f.reading);
      f.reading = b.stones[((index < 0 ? n - 1 : index) + n + (key === 'older' ? -1 : 1)) % n]!.id;
      this.render('main');
      this.el.querySelector<HTMLButtonElement>(`[data-act="${key}"]`)?.focus();
      return;
    }
    if (key.startsWith('revisit-')) {
      if (f.revisit(key.slice(8))) return this.close();
      return this.message('这处旧址已经找不到了。');
    }
    if (key === 'pick-road') {
      const group = this.el.querySelector<HTMLElement>('.tj-roads');
      const current =
        group?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? group?.querySelector('button');
      if (!group || !current) return this.render('main');
      group.scrollIntoView({ block: 'center' });
      current.focus({ preventScroll: true });
      return;
    }
    const place = /^go-(gate|contest|visit)-(c-?\d+_-?\d+)$/.exec(key);
    if (place) {
      if (f.goTo(place[2]!, place[1] === 'gate' ? 'gate' : place[1] === 'visit' ? 'visit' : 'contest'))
        return this.close();
      return this.message('路上有变，再看一眼洲图。');
    }
    if (key === 'see-tide' || key === 'see-light' || key === 'see-echo') {
      this.page = key.slice(4) as Thread;
      return this.render('main');
    }
    const echo = /^(hear|sail|etch)-([012])$/.exec(key);
    if (key === 'listen' || echo) {
      const variant = echo ? Number(echo[2]) : undefined;
      if (echo?.[1] === 'etch' && variant !== undefined) {
        if (f.etch(variant)) {
          this.render('main');
          this.message('水痕刻在了' + f.well!.name + '的井沿上。');
          return;
        }
        return this.message('一口井只能留一道水痕。到另一口村井试试。');
      }
      if (echo?.[1] === 'sail' ? f.recall(variant) : f.listen(variant)) return this.close();
      return this.message('水声断了。看看两村的归属，回到井边再试。');
    }
    if (key === 'reply-well' || key === 'reply-road') {
      if (f.routeReply(key === 'reply-well')) return this.close();
      return this.message('井里的路断了。沿路走回去看看吧。');
    }
    if (key === 'to-gate' || key === 'to-well' || key === 'to-voice') {
      if (f.routeLetter(key === 'to-gate' ? 'gate' : key === 'to-well' ? 'well' : 'voice'))
        return this.close();
      return this.render('main');
    }
    if (key.startsWith('study-')) {
      f.portrait = b.fish.find((k) => k === key.slice(6));
      if (!f.portrait) return;
      this.ctx.events.emit('journal:paper', { touch: 'turn' });
      this.render('main');
      this.el.querySelector<HTMLElement>('.tj-leaf')?.focus({ preventScroll: true });
      return;
    }
    if (key.startsWith('fold-') && f.fold(key.slice(5))) {
      const y = this.el.querySelector('.tj-leaf')!.scrollTop;
      this.render('main');
      this.el.querySelector('.tj-leaf')!.scrollTop = y;
      this.el.querySelector<HTMLButtonElement>(`[data-act="${key}"]`)?.focus({ preventScroll: true });
      this.message(b.paper ? '下一次循着线索走，它就会跟来。' : '又折回了原来的朱红纸鱼。');
      return;
    }
    if (key === 'rest' || key === 'seek') {
      if (key === 'rest' ? f.rest() : f.onward()) return this.close();
      this.message('天色或位置变了，重新看看这张拓片。');
      return;
    }
    if (key === 'pin' || key === 'auto' || key === 'roam') {
      const focus = key === 'pin' ? this.page : key;
      if (focus === 'front') b.crossing = undefined;
      f.select(focus);
      this.close();
      return;
    }
    if (this.puzzle && /^(up|down)[01]$/.test(key)) {
      this.fish = Number(key.slice(-1));
      return this.move(this.offsets[this.fish]! + (key.startsWith('up') ? -1 : 1));
    }
    if (key === 'align') {
      if (!alignFish(b, !!f.well, ...this.offsets)) {
        this.askedForHint = true;
        this.move(this.offsets[this.fish]!);
        this.message(!f.well ? '要在井边站稳。' : '看两端的朱红缺口，让两只鱼眼和缺口一样高。');
        return;
      }
      this.ctx.events.emit('journal:paper', { touch: 'seal' });
      f.save();
      this.render('main');
      return;
    }
    if (key === 'home' || key === 'drift' || key === 'both') {
      if (f.choose(key)) return this.close();
    } else if (key === 'recall') {
      if (f.recall()) return this.close();
      return this.message('灯影断了。确认两村归属，稍后再试。');
    } else if (
      (key === 'hang' && f.hang('well')) ||
      (key === 'gate' && f.gate !== undefined && f.hang(f.gate)) ||
      (key === 'answer' && f.answer())
    ) {
      return this.close();
    }
    this.message('得回到村井边，站稳了再试。');
  }

  // Settlement names arrive asynchronously. Update the text in
  // place so a focused button and the player's scroll position survive.
  private fillNames(attempt = 0) {
    if (!this.el.open || this.page !== 'front') return;
    let pending = false;
    for (const node of this.el.querySelectorAll<HTMLElement>('[data-town]')) {
      const id = node.dataset.town!,
        e = this.ctx.cities.entranceOf(id);
      const name = e && this.ctx.cities.nameOf(e);
      if (!name) pending = true;
      else {
        const { lamp, errand, marks, letter, entries } = this.field.book;
        const sources = [lamp, errand, letter?.to, ...marks, ...entries];
        const tag = node.closest('button')?.querySelector('small:last-child');
        if (tag && sources.some((note) => note?.village === name && note.city !== id)) {
          tag.textContent += ' · ' + (sources.some((note) => note?.city === id) ? '旧地' : '同名异地');
        }
        node.textContent = name;
        delete node.dataset.town;
      }
    }
    if (pending && attempt < 24) this.nameTimer = window.setTimeout(() => this.fillNames(attempt + 1), 180);
  }
  private checkEdge() {
    const leaf = this.el.open && this.el.querySelector('.tj-leaf');
    if (leaf) leaf.classList.toggle('tj-more', leaf.scrollHeight > leaf.scrollTop + leaf.clientHeight + 2);
  }
  private flagBookmark() {
    const f = this.field;
    const d = f.lostInk;
    if (!d) return '';
    const e = d.scene.kind === 'city' && this.ctx.cities.entranceOf(d.scene.id);
    const place = d.scene.kind === 'wild' ? '野外' : (e && this.ctx.cities.nameOf(e)) || '村里';
    const distance = Math.round(
      Math.hypot(d.x - this.ctx.player.position.x, d.z - this.ctx.player.position.z),
    );
    const far = distance >= 1000;
    const via = far ? '远处' : `约 ${distance} 米`;
    const label = f.returning ? '收起红旗' : `找回 ${d.ink} 墨`;
    return `<button type="button" class="tj-flag" data-act="flag" aria-pressed="${f.returning}"
      title="${f.returning ? '收起红旗，接着走原来的路' : '红旗指向掉落的墨。找回后，接着走原来的路。'}">
      <svg viewBox="0 0 36 42" aria-hidden="true">
        <path fill="#61452e" d="m9 3 2-1-1 35-2 2z"/>
        <path fill="#ad331d" d="M10 5c8-6 14 6 24 1l-7 8 6 8c-10 3-16-7-23-2Z"/>
        <path fill="#ce5436" d="M10 6c9-5 15 6 21 2l-5 6c-7 1-10-6-16-4Z"/>
        <path fill="#f7db99" d="m18 9 3 4-4 3-2-4z"/>
        <path fill="#a4311b" d="M9 18c0 5 1 9-6 12l4-6-4 1 5-7zM11 20l7 7-6-2 1 5z"/>
        <ellipse fill="#61452e" cx="11" cy="37" rx="9" ry="1.3" opacity=".55"/>
      </svg>
      <span>${label}</span><small>${escapeText(place)} · ${via}</small>
    </button>`;
  }
  private render(focus: 'main' | 'nav') {
    if (focus === 'nav') this.ctx.events.emit('journal:paper', { touch: 'turn' });
    window.clearTimeout(this.nameTimer);
    const f = this.field;
    const list = leaves(f);
    if (!list.some((p) => p.id === this.page)) this.page = 'tide';
    const p = pageFor(f, this.page, this.offsets, this.askedForHint);
    const pinned = f.book.focus === this.page;
    this.puzzle = !!p.puzzle;
    const keys = this.field.picking
      ? '← → 挑选'
      : this.puzzle
        ? '方向键 对齐'
        : (p.actions?.match(/<button /g)?.length ?? 0) > 1
          ? 'Tab 选项'
          : '方向键 翻页';
    this.el.dataset.fish = String(this.fish);
    this.el.dataset.page = this.page;
    this.el.classList.toggle('tj-puzzle', this.puzzle);
    const nav = list
      .map(
        (
          item,
        ) => `<button type="button" data-page="${item.id}" aria-current="${this.page === item.id ? 'page' : 'false'}">
      <span>${item.name}</span><small>${escapeText(item.note)}</small>${f.book.focus === item.id ? '<i>在寻</i>' : ''}</button>`,
      )
      .join('');
    this.el.innerHTML = `<div class="tj-bind">
      <aside><h2 id="tj-title">听潮手记<span aria-hidden="true">澜</span></h2>
        <nav aria-label="手记目录">${nav}</nav>
        ${this.flagBookmark()}
        <div class="tj-mode">
          <button data-act="auto" aria-pressed="${f.book.focus === 'auto'}">随行指引</button>
          <button data-act="roam" aria-pressed="${f.book.focus === 'roam'}">自由走走</button>
        </div>
      </aside>
      <article>
        <header><span>${today(f)}</span>${f.canWaitAtWell ? '<button type="button" data-act="dawn">在井边等到天亮</button>' : ''}<button data-act="close" aria-label="合上手记">×</button></header>
        <div class="tj-leaf" tabindex="0">
          <h3>${p.title}</h3>${p.art}${p.caption ? `<div class="tj-caption">${p.caption}</div>` : ''}
          ${p.text ? `<p class="tj-note">${p.text}</p>` : ''}${p.controls ?? ''}
          ${p.fixedHint ? '' : `<p class="tj-hint">${p.hint}</p>`}
        </div>
        <i class="tj-fall" aria-hidden="true"></i>
        ${p.fixedHint ? `<p class="tj-choice" id="tj-choice">${p.hint}</p>` : ''}
        <div class="tj-message" role="status"></div>
        <footer${p.fixedHint ? ' aria-describedby="tj-choice"' : ''}>
          <small><span class="tj-keys">${keys}　·　L 合上</span><span class="tj-direction">方向键 选去处　·　回车 出发</span>${this.ctx.net ? '　联机中，世界仍在继续' : ''}</small>
          <div>${p.actions || (pinned ? action('auto', '收起这条线索') : action('pin', this.page === 'stone' && f.canDrift ? '随灯寻迹' : '循此线索', true))}</div>
        </footer>
      </article>
    </div>`;
    const primary = focus === 'nav' ? '[aria-current="page"]' : 'footer button';
    const selected = this.el.querySelector<HTMLButtonElement>(primary);
    selected?.focus({ preventScroll: true });
    this.el.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    this.fillNames();
    if (this.page === 'echo' && f.unreadSight !== undefined) {
      const passage = this.el.querySelector('details[open] .tj-sight');
      const leaf = this.el.querySelector('.tj-leaf');
      if (passage && leaf) {
        if (passage.getBoundingClientRect().bottom > leaf.getBoundingClientRect().bottom - 28)
          passage.closest('details')?.scrollIntoView({ block: 'start' });
        f.unreadSight = undefined;
      }
    }
    this.checkEdge();
  }
  private show(page?: Thread) {
    if (
      this.el.open ||
      this.ctx.input.suspended ||
      this.ctx.dungeons?.active ||
      this.ctx.arena?.inside ||
      !this.ctx.combat.alive
    )
      return;
    this.field.company.stop();
    if (this.field.aiming || this.field.studying) page = 'fish';
    // A short T can still be waiting for key-up during this same frame.
    // Offline, opening the journal pauses the simulation immediately.
    this.field.putAway();
    if (this.field.wind.flight) {
      this.field.wind.stop();
      this.field.wind.reading = true;
      page = 'fish';
    }
    this.panel.open = false;
    const { input } = this.ctx;
    input.suspended = true;
    input.clear();
    input.exitLock();
    this.pause(true);
    const pin = this.field.focus;
    this.page = page ?? this.field.fresh ?? (pin === 'auto' || pin === 'roam' ? this.page : pin);
    const stone = this.field.stone;
    if (stone && this.field.book.stones.some((m) => m.id === stone.id)) this.field.reading = stone.id;
    this.field.fresh = undefined;
    this.el.showModal();
    this.ctx.events.emit('journal:paper', { touch: 'turn' });
    this.render('main');
  }
  private close(relock = true) {
    if (!this.el.open) return;
    if (relock) this.ctx.events.emit('journal:paper', { touch: 'fold' });
    window.clearTimeout(this.nameTimer);
    this.field.readingReport = undefined;
    this.field.portrait = undefined;
    this.field.picking = undefined;
    this.field.company.reading = undefined;
    this.field.company.making = undefined;
    this.field.wind.reading = false;
    this.field.spring.preview = undefined;
    this.field.clearRecipient();
    this.drag = undefined;
    this.el.close();
    const { input } = this.ctx;
    input.clear();
    input.suspended = false;
    this.pause(false);
    this.canvas.focus();
    if (relock) void input.requestLock();
  }
  update(dt: number) {
    const { input, state } = this.ctx;
    if (input.suspended) {
      this.field.putAway();
      this.field.company.stop();
      return;
    }
    if (input.consume('journal') || (state.observing && input.consume('character'))) this.show();
    else if (!this.panel.open) this.field.update(dt);
    else {
      this.field.putAway();
      this.field.company.stop();
    }
  }
  dispose() {
    window.clearTimeout(this.nameTimer);
    for (const off of this.release) off();
    this.field.dispose();
    this.el.remove();
  }
}
