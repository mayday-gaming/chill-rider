import type { Track } from '../audio/radio';
import type { Challenge } from '../game/challenges';
import type { Orders } from '../game/orders';
import type { Quests } from '../game/quests';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

const fmt = (s: number) => {
  const v = Math.max(0, Math.ceil(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

export class Hud {
  private el = {
    hud: $('hud'),
    place: $('place'),
    phase: $('phase'),
    goal: $('goal'),
    orders: $('orders'),
    tips: $('tips'),
    speed: $('speed'),
    toast: $('toast'),
    radio: $('radio'),
    track: $('radio-track'),
    key: $('radio-key'),
    station: $('radio-station'),
    lvl: $('lvl'),
    xpbar: $('xpbar'),
    xp: $('lvl'),
    xpLabel: $('xp-label'),
    gauge: $('gauge-fill'),
    gaugeState: $('gauge-state'),
    keys: $('hint'),
    goalMini: $('goal-mini'),
    cashMini: $('cash-mini'),
    questLog: $('quest-log'),
    finds: $('finds'),
    challenges: $('challenges'),
    streak: $('streak'),
    badge: $('badge'),
    me: $('me'),
    tasks: $('tasks-btn'),
    tasksCount: $('tasks-count'),
    drawer: $('drawer'),
  };
  private lastTips = '';
  private tasksDone = 0;
  private tasksTotal = 0;
  private quests = 0;

  constructor() {
    this.el.tasks.addEventListener('click', () => this.toggleDrawer());
  }

  toggleDrawer(open?: boolean) {
    this.el.drawer.classList.toggle('open', open);
  }

  /** flash the drawer open for a few seconds (new quest step, challenge done) */
  peekDrawer(ms = 3500) {
    if (this.el.drawer.classList.contains('open')) return;
    this.el.drawer.classList.add('open');
    window.setTimeout(() => this.el.drawer.classList.remove('open'), ms);
  }

  private updateTasks() {
    const parts = [];
    if (this.quests) parts.push(`📜 ${this.quests}`);
    if (this.tasksTotal) parts.push(`🎯 ${this.tasksDone}/${this.tasksTotal}`);
    const t = parts.join('  ');
    if (this.el.tasksCount.textContent !== t) {
      this.el.tasksCount.textContent = t;
      this.el.tasks.classList.remove('bump');
      void this.el.tasks.offsetWidth;
      this.el.tasks.classList.add('bump');
    }
    this.el.tasks.style.display = t ? '' : 'none';
    this.el.tasks.classList.toggle('done-all', !this.quests && this.tasksDone === this.tasksTotal);
  }

  /** the cash chip, for things that fly into it */
  cashRect() {
    return this.el.tips.getBoundingClientRect();
  }

  /** coins fly from a screen point into the cash chip */
  coins(fromX: number, fromY: number, n: number) {
    const to = this.cashRect();
    const tx = to.left + to.width / 2;
    const ty = to.top + to.height / 2;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('span');
      c.className = 'coin';
      c.textContent = '●';
      document.body.append(c);
      const sx = fromX + (Math.random() - 0.5) * 80;
      const sy = fromY + (Math.random() - 0.5) * 40;
      const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 160;
      const my = Math.min(sy, ty) - 60 - Math.random() * 80;
      const anim = c.animate(
        [
          { transform: `translate(${sx}px, ${sy}px) scale(0.4)`, opacity: 0 },
          { transform: `translate(${mx}px, ${my}px) scale(1.15)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.6)`, opacity: 1 },
        ],
        { duration: 650 + i * 60, delay: i * 45, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' },
      );
      anim.onfinish = () => {
        c.remove();
        this.el.tips.classList.remove('bump');
        void this.el.tips.offsetWidth;
        this.el.tips.classList.add('bump');
      };
    }
  }
  private badgeQueue: { title: string; desc: string; icon: string }[] = [];
  private badgeBusy = false;
  private lastChallenges = '';
  private lastStreak = -1;
  private last = '';
  private toastTimer = 0;

  setVisible(v: boolean) {
    this.el.hud.classList.toggle('hidden', !v);
  }

  setPlace(name: string) {
    this.el.place.textContent = name;
  }

  update(s: { speed: number; phase: string; orders: Orders; time: number; tips: number; targetId: number | null; riderX: number; riderY: number; surface?: string; braking?: boolean }) {
    const kmh = Math.round(s.speed * 3.6);
    this.el.speed.textContent = String(kmh);
    const frac = Math.min(1, kmh / 40);
    this.el.gauge.style.strokeDasharray = `${(frac * 75).toFixed(1)} 100`;
    this.el.gauge.style.stroke = s.braking ? '#ff9aa8' : kmh > 30 ? '#ffd27a' : '#fff1b8';
    const state = s.braking ? 'braking' : s.surface ?? '';
    if (this.el.gaugeState.textContent !== state) this.el.gaugeState.textContent = state;
    if (s.time > 20 && !this.el.keys.classList.contains('fade')) this.el.keys.classList.add('fade');
    if (this.el.phase.textContent !== s.phase) this.el.phase.textContent = s.phase;

    const o = s.orders;
    const pips = Array.from({ length: o.goal }, (_, i) => `<i class="${i < o.delivered ? 'on' : ''}"></i>`).join('');
    const goal = `📦 ${o.delivered}/${o.goal}<span class="pips">${pips}</span>`;

    this.renderOrders(o, s.time, s.riderX, s.riderY);
    const cash = `${s.tips.toFixed(0)} €`;
    if (this.el.cashMini.textContent !== cash) this.el.cashMini.textContent = cash;
    const mini = `${o.delivered}/${o.goal}`;
    if (this.el.goalMini.textContent !== mini) this.el.goalMini.textContent = mini;
    const tips = `${s.tips.toFixed(2)} €`;
    if (tips !== this.lastTips) {
      this.lastTips = tips;
      this.el.tips.textContent = tips;
    }
    if (goal !== this.last) {
      this.last = goal;
      this.el.goal.innerHTML = goal;
    }
  }

  /**
   * The order cards are kept and updated in place: rebuilding them ten times a
   * second restarted their entrance animation and made them flicker.
   */
  private cards = new Map<number, { el: HTMLElement; addr: HTMLElement; timer: HTMLElement; what: HTMLElement }>();
  private emptyEl: HTMLElement | null = null;
  private moreEl: HTMLElement | null = null;

  private renderOrders(o: Orders, time: number, rx: number, ry: number) {
    const box = this.el.orders;
    const set = (el: HTMLElement, v: string) => {
      if (el.textContent !== v) el.textContent = v;
    };
    if (!o.carried.length) {
      for (const c of this.cards.values()) c.el.remove();
      this.cards.clear();
      this.moreEl?.remove();
      this.moreEl = null;
      const anyWaiting = [...o.waiting.values()].some(Boolean);
      const msg = anyWaiting ? 'Ride to a shop with a 📦 to pick up an order' : 'Shops are preparing orders…';
      if (!this.emptyEl) {
        this.emptyEl = document.createElement('div');
        this.emptyEl.className = 'order empty';
        box.append(this.emptyEl);
      }
      set(this.emptyEl, msg);
      return;
    }
    this.emptyEl?.remove();
    this.emptyEl = null;
    const dist = (x: (typeof o.carried)[number]) => Math.hypot(x.house.stopX - rx, x.house.stopY - ry);
    const list = [...o.carried].sort((a, b) => dist(a) - dist(b));
    const alive = new Set(list.map((x) => x.id));
    for (const [id, c] of this.cards) {
      if (!alive.has(id)) {
        c.el.remove();
        this.cards.delete(id);
      }
    }
    list.forEach((ord, i) => {
      let c = this.cards.get(ord.id);
      if (!c) {
        const el = document.createElement('div');
        el.className = 'order';
        const [r, g, b] = ord.color;
        el.style.setProperty('--c', `rgb(${r},${g},${b})`);
        el.innerHTML = '<span class="sw"></span><span class="addr"></span><span class="timer"></span><span class="what"></span>';
        c = { el, addr: el.querySelector('.addr')!, timer: el.querySelector('.timer')!, what: el.querySelector('.what')! };
        set(c.addr, `${ord.kind === 'rush' ? '⚡ ' : ord.kind === 'vip' ? '★ ' : ''}${ord.house.no} ${ord.house.street}`);
        this.cards.set(ord.id, c);
      }
      const cls = `order${i === 0 ? ' target' : ' small'}`;
      if (c.el.className !== cls) c.el.className = cls;
      // keep the DOM order matching the distance order without re-inserting needlessly
      if (box.children[i] !== c.el) box.insertBefore(c.el, box.children[i] ?? null);
      const left = ord.deadline - time;
      const tcls = `timer ${left < 0 ? 'late' : left < 12 ? 'warn' : ''}`;
      if (c.timer.className !== tcls) c.timer.className = tcls;
      set(c.timer, left < 0 ? 'late' : fmt(left));
      const d = Math.round(dist(ord) / 5) * 5;
      const cond = ord.fragile ? ` · fragile ${Math.round(ord.condition * 100)}%` : '';
      set(c.what, i === 0 ? `${ord.item} · ${ord.shop.shop!.name}${cond} · ${d} m` : `${d} m`);
    });
    if (list.length > 1) {
      if (!this.moreEl) {
        this.moreEl = document.createElement('span');
        this.moreEl.className = 'more';
      }
      const label = `+${list.length - 1} more ▾`;
      const dots = list.slice(1).map((x) => `rgb(${x.color.join(',')})`).join('|');
      if (this.moreEl.dataset.k !== label + dots) {
        this.moreEl.dataset.k = label + dots;
        this.moreEl.innerHTML = list.slice(1).map((x) => `<i style="background:rgb(${x.color.join(',')})"></i>`).join('') + ` ${label}`;
      }
      if (box.lastElementChild !== this.moreEl) box.append(this.moreEl);
    } else {
      this.moreEl?.remove();
      this.moreEl = null;
    }
  }

  setXp(level: number, xp: number, need: number, pulse = false) {
    this.el.lvl.textContent = String(level);
    this.el.me.style.setProperty('--xp', String(Math.max(0, Math.min(1, xp / need))));
    this.el.xpbar.style.width = `${Math.round((xp / need) * 100)}%`;
    this.el.xpLabel.textContent = `${Math.round(xp)}/${need} xp`;
    if (pulse) {
      this.el.xp.classList.remove('pulse');
      void this.el.xp.offsetWidth;
      this.el.xp.classList.add('pulse');
    }
  }

  setChallenges(list: Challenge[]) {
    const html = list
      .map((c) => {
        const prog = c.target >= 100 ? `${(c.progress / 1000).toFixed(1)}/${(c.target / 1000).toFixed(1)} km` : `${c.progress}/${c.target}`;
        return `<div class="ch${c.done ? ' done' : ''}"><span class="box">${c.done ? '✓' : ''}</span><span>${esc(c.text)}</span><em>${c.done ? `+${c.reward}€` : prog}</em></div>`;
      })
      .join('');
    if (html !== this.lastChallenges) {
      const doneBefore = this.tasksDone;
      this.lastChallenges = html;
      this.el.challenges.innerHTML = html;
      this.tasksDone = list.filter((c) => c.done).length;
      this.tasksTotal = list.length;
      this.updateTasks();
      if (this.tasksDone > doneBefore) this.peekDrawer();
    }
  }

  private lastQuests = '';

  setQuests(q: Quests, time: number) {
    const html = q.active
      .map((quest) => {
        const st = q.current(quest);
        const left = quest.limit > 0 ? Math.max(0, quest.limit - (time - quest.startedAt)) : -1;
        const t = left >= 0 ? `${Math.floor(left / 60)}:${String(Math.ceil(left % 60) % 60).padStart(2, '0')}` : '';
        return `<div class="ql"><i>${st?.icon ?? '📜'}</i><b>${esc(quest.title)}</b><em>${t}</em><span>${esc(st?.text ?? '')}</span></div>`;
      })
      .join('');
    if (html !== this.lastQuests) {
      const had = this.lastQuests;
      this.lastQuests = html;
      this.el.questLog.innerHTML = html;
      this.quests = q.active.length;
      this.updateTasks();
      if (html && html !== had) this.peekDrawer();
    }
  }

  setFinds(cards: number, secrets: number, totalSecrets: number) {
    const t = `✉ ${cards}/3 · 🗝 ${secrets}/${totalSecrets}`;
    if (this.el.finds.textContent !== t) this.el.finds.textContent = t;
  }

  setStreak(streak: number, mul: number) {
    if (streak === this.lastStreak) return;
    const up = streak > this.lastStreak;
    this.lastStreak = streak;
    this.el.streak.textContent = streak >= 2 ? `🔥 ×${mul.toFixed(1)}` : '';
    if (up && streak >= 2) {
      this.el.streak.classList.remove('bump');
      void this.el.streak.offsetWidth;
      this.el.streak.classList.add('bump');
    }
  }

  badge(title: string, desc: string, icon = '🏅') {
    this.badgeQueue.push({ title, desc, icon });
    if (!this.badgeBusy) this.nextBadge();
  }

  private nextBadge() {
    const b = this.badgeQueue.shift();
    if (!b) {
      this.badgeBusy = false;
      return;
    }
    this.badgeBusy = true;
    this.el.badge.innerHTML = `<span class="medal">${b.icon}</span><span><b>${esc(b.title)}</b>${esc(b.desc)}</span>`;
    this.el.badge.classList.add('show');
    setTimeout(() => {
      this.el.badge.classList.remove('show');
      setTimeout(() => this.nextBadge(), 500);
    }, 2800);
  }

  clearToast() {
    clearTimeout(this.toastTimer);
    this.el.toast.classList.remove('show');
  }

  setRadio(on: boolean) {
    this.el.radio.classList.toggle('on', on);

  }

  setTrack(t: Track) {
    this.el.track.textContent = t.title;
    this.el.key.textContent = `${t.station.freq}`;
    this.el.station.textContent = t.station.name;
    this.el.radio.style.setProperty('--st-a', t.station.color[0]);
    this.el.radio.style.setProperty('--st-b', t.station.color[1]);
  }

  toast(text: string, sub = '', ms = 2400, big = false) {
    this.el.toast.classList.toggle('big', big);
    this.el.toast.classList.remove('show');
    void this.el.toast.offsetWidth;
    this.el.toast.innerHTML = '';
    this.el.toast.append(text);
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      this.el.toast.append(s);
    }
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.el.toast.classList.remove('show'), ms);
  }
}
