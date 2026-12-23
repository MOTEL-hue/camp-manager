// כלים משותפים לממשק: בניית אלמנטים, חלונות, הודעות, ושמירה עם ביטול פעולה.
(function () {
  'use strict';

  // el('div', {class: 'x', onclick: fn}, 'טקסט', child) - טקסט תמיד כ-textContent, כך ששמות מקובץ לא יוכלו להזריק HTML.
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'class') node.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k === 'value') node.value = v;
        else if (k === 'checked') node.checked = !!v;
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      node.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  let toastTimer;
  function toast(msg, action) {
    const t = document.getElementById('toast');
    clear(t);
    t.appendChild(document.createTextNode(msg));
    if (action) t.appendChild(el('button', { class: 'btn small', onclick: () => { t.classList.add('hidden'); action.fn(); } }, action.label));
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), action ? 7000 : 3000);
  }

  // modal({title, body, buttons:[{label, primary, danger, onclick(close) -> false להשאיר פתוח}], wide})
  function modal(opts) {
    const root = document.getElementById('modal-root');
    let back;
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); if (opts.onclose) opts.onclose(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const foot = el('div', { class: 'modal-foot' });
    for (const b of opts.buttons || [{ label: 'סגור' }]) {
      foot.appendChild(el('button', {
        class: 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''),
        onclick: async () => {
          if (b.onclick) { const r = await b.onclick(close); if (r === false) return; }
          close();
        },
      }, b.label));
    }
    back = el('div', { class: 'modal-back', onmousedown: (e) => { if (e.target === back && !opts.sticky) close(); } },
      el('div', { class: 'modal' + (opts.wide ? ' wide' : '') },
        el('div', { class: 'modal-head' }, el('h2', null, opts.title || ''), el('button', { class: 'btn ghost', onclick: close, title: 'סגור' }, '✕')),
        el('div', { class: 'modal-body' }, opts.body),
        foot));
    root.appendChild(back);
    document.addEventListener('keydown', onKey);
    const first = back.querySelector('.modal-body input, .modal-body select, .modal-body textarea');
    if (first) setTimeout(() => first.focus(), 30);
    return close;
  }

  function confirmBox(title, text, okLabel) {
    return new Promise((resolve) => {
      let answered = false;
      modal({
        title,
        body: el('p', null, text),
        buttons: [
          { label: okLabel || 'אישור', primary: true, danger: true, onclick: () => { answered = true; resolve(true); } },
          { label: 'ביטול' },
        ],
        onclose: () => { if (!answered) resolve(false); },
      });
    });
  }

  function promptBox(title, label, value) {
    return new Promise((resolve) => {
      let done = false;
      const input = el('input', { type: 'text', value: value || '', style: { width: '100%' } });
      const close = modal({
        title,
        body: el('label', { class: 'field' }, el('span', null, label), input),
        buttons: [
          { label: 'אישור', primary: true, onclick: () => { done = true; resolve(input.value.trim()); } },
          { label: 'ביטול' },
        ],
        onclose: () => { if (!done) resolve(null); },
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { done = true; resolve(input.value.trim()); close(); } });
    });
  }

  function field(label, input) {
    return el('label', { class: 'field' }, el('span', null, label), input);
  }

  function select(options, value, attrs) {
    const s = el('select', attrs || null);
    for (const o of options) {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      const opt = el('option', { value: v }, l);
      if (String(v) === String(value)) opt.selected = true;
      s.appendChild(opt);
    }
    return s;
  }

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* תאריך לועזי בלבד (לייצוא לאקסל, שם צריך עמודת תאריך נקייה) */
  function fmtDateG(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return d && m && y ? `${d}/${m}/${y}` : iso;
  }

  /* התאריך העברי: "י״ג טבת תשפ״ז". האותיות מחושבות כאן כדי שייראו אותו דבר בכל מחשב. */
  const HEB = (() => { try { return new Intl.DateTimeFormat('he-u-ca-hebrew-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return null; } })();
  function gematria(n) {
    const ones = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'], tens = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
    const hundreds = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
    n %= 1000;
    const rest = n % 100;
    let s = hundreds[Math.floor(n / 100)] + (rest === 15 ? 'טו' : rest === 16 ? 'טז' : tens[Math.floor(rest / 10)] + ones[rest % 10]);
    return s.length === 1 ? s + '׳' : s.slice(0, -1) + '״' + s.slice(-1);
  }
  function hebDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m || !HEB) return '';
    try {
      const p = {};
      HEB.formatToParts(new Date(+m[1], +m[2] - 1, +m[3], 12)).forEach((x) => { p[x.type] = x.value; });
      return p.day && p.month && p.year ? `${gematria(+p.day)} ${p.month} ${gematria(+p.year)}` : '';
    } catch (e) { return ''; }
  }

  /* בכל תאריך בתוכנה: העברי קודם (העיקרי) והלועזי בסוגריים */
  function fmtDate(iso) {
    const g = fmtDateG(iso), h = hebDate(iso);
    return h ? `${h} (${g})` : g;
  }

  function kpi(label, value, sub, cls) {
    return el('div', { class: 'kpi ' + (cls || '') }, el('div', { class: 'label' }, label), el('div', { class: 'value' }, value), sub ? el('div', { class: 'sub' }, sub) : null);
  }

  function pill(status) {
    return el('span', { class: 'pill ' + status }, Logic.STATUS_LABEL[status]);
  }

  // מאגר הנתונים: שמירה מושהית קצרה, וביטול פעולה (Ctrl+Z) על ידי צילומי מצב.
  const Store = {
    db: null,
    undoStack: [],
    redoStack: [],
    saveTimer: null,
    lastSnapshot: null,
    async load() {
      const data = await window.api.loadDb();
      this.db = data || Logic.emptyDb();
      migrate(this.db);
      this.lastSnapshot = JSON.stringify(this.db);
      if (!data) await window.api.saveDb(this.db);
    },
    // פרויקטים שמסונכרנים לאתר: כל פריט שהשתנה מקבל חותמת זמן, כדי שהמיזוג ידע מה חדש יותר.
    // בפרויקט ששותף איתך: שינוי שההרשאה שלך לא מתירה (למשל מחיקה) מבוטל מיד, עם הסבר.
    // (גם האתר בודק את זה - כאן זה כדי שלא ייראה כאילו השינוי נשמר.)
    stampSynced(prevDb) {
      if (!this.db.projects.some((p) => p.cloud && p.cloud.sync)) return;
      const before = new Map(((prevDb && prevDb.projects) || []).map((p) => [p.id, p]));
      const now = Date.now();
      const me = window.Cloud && Cloud.account ? Cloud.account.id : null;
      let blocked = null;
      this.db.projects = this.db.projects.map((pr) => {
        if (!(pr.cloud && pr.cloud.sync)) return pr;
        const prev = before.get(pr.id) || null;
        const role = pr.cloud.role || 'owner';
        if (prev && role !== 'owner') {
          const v = Sync.violations(prev, pr, role, me);
          if (v.length) { blocked = { role, v: v[0] }; return prev; }
        }
        Sync.stamp(prev, pr, now, me);
        return pr;
      });
      if (blocked) {
        const what = { delete: 'למחוק את זה', edit: 'לשנות פריט שלא את/ה הוספת', meta: 'לשנות את הגדרות הפרויקט', add: 'להוסיף או לשנות' }[blocked.v.what];
        toast('אין לך הרשאה ' + what + ' בפרויקט הזה (ההרשאה שלך: ' + Sync.rights(blocked.role).label + ')');
        setTimeout(() => window.App && App.render(), 0);
      }
    },
    // לקרוא אחרי כל שינוי ב-db. מצב הקודם נשמר לביטול.
    commit() {
      Logic.setProjects(this.db.projects);
      if (this.db.projects.some((p) => p.cloud && p.cloud.sync)) this.stampSynced(JSON.parse(this.lastSnapshot));
      const now = JSON.stringify(this.db);
      if (now === this.lastSnapshot) return;
      this.undoStack.push(this.lastSnapshot);
      if (this.undoStack.length > 60) this.undoStack.shift();
      this.redoStack = [];
      this.lastSnapshot = now;
      this.scheduleSave();
      if (this.onCommit) this.onCommit();
    },
    // גרסה שהגיעה מהאתר: מחליפים בלי ליצור צעד ביטול ובלי חותמות חדשות.
    replaceProject(pr) {
      const i = this.db.projects.findIndex((p) => p.id === pr.id);
      if (i >= 0) this.db.projects[i] = pr; else this.db.projects.push(pr);
      migrate(this.db);
      this.lastSnapshot = JSON.stringify(this.db);
      this.scheduleSave();
    },
    scheduleSave() {
      const st = document.getElementById('save-state');
      st.textContent = 'שומר...';
      st.classList.add('dirty');
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.flush(), 400);
    },
    async flush() {
      clearTimeout(this.saveTimer);
      const st = document.getElementById('save-state');
      try {
        await window.api.saveDb(this.db);
        st.textContent = 'נשמר ✓';
        st.classList.remove('dirty');
      } catch (e) {
        st.textContent = 'שגיאה בשמירה!';
        toast('השמירה נכשלה: ' + e.message);
      }
    },
    undo() {
      if (!this.undoStack.length) { toast('אין מה לבטל'); return false; }
      this.redoStack.push(this.lastSnapshot);
      const before = this.db;
      this.db = JSON.parse(this.undoStack.pop());
      // ביטול הוא שינוי חדש מבחינת הסנכרון - אחרת הגרסה שבאתר הייתה "מחזירה" את מה שבוטל.
      this.stampSynced(before);
      this.lastSnapshot = JSON.stringify(this.db);
      this.scheduleSave();
      if (this.onCommit) this.onCommit();
      return true;
    },
    redo() {
      if (!this.redoStack.length) return false;
      this.undoStack.push(this.lastSnapshot);
      const before = this.db;
      this.db = JSON.parse(this.redoStack.pop());
      this.stampSynced(before);
      this.lastSnapshot = JSON.stringify(this.db);
      this.scheduleSave();
      if (this.onCommit) this.onCommit();
      return true;
    },
  };

  const migrate = Logic.migrate;

  /* ליד כל שדה תאריך: התאריך העברי, מתעדכן כשמשנים (גם בשדות שנוספים אחר כך) */
  function hebLabels(root) {
    if (typeof document === 'undefined') return;
    (root || document).querySelectorAll('input[type="date"]').forEach((input) => {
      let label = input._heb;
      if (!label || !label.isConnected) {
        label = document.createElement('small');
        label.className = 'heb-date';
        label.style.cssText = 'display:block;font-weight:600';
        input._heb = label;
        input.insertAdjacentElement('afterend', label);
        input.addEventListener('input', () => { label.textContent = hebDate(input.value); });
        input.addEventListener('change', () => { label.textContent = hebDate(input.value); });
      }
      label.textContent = hebDate(input.value);
    });
  }
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    let timer = 0;
    const later = () => { clearTimeout(timer); timer = setTimeout(() => hebLabels(), 50); };
    const start = () => { hebLabels(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }

  window.UI = { el, clear, toast, modal, confirmBox, promptBox, field, select, today, fmtDate, fmtDateG, hebDate, kpi, pill, Store, migrate };
})();
