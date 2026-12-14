// kranch-cloud.js — ربط الموقع بـ Firebase: حسابات العملاء + حفظ الطلبات + شاشة "طلباتك"
//
// وضع التشغيل:
//   DEFAULT_ON = false  → كل العملاء يبعتوا على واتساب زي دلوقتي (الوضع الآمن).
//   للتجربة على موبايلك بس: افتح الموقع بالرابط ...?cloud=1  (وللرجوع ...?cloud=0)
//   لما نجهز ونجرّب كل حاجة: غيّر DEFAULT_ON لـ true وكل العملاء هيبعتوا من Firebase.
const DEFAULT_ON = false;

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
const firebaseConfig = {
  apiKey: 'AIzaSyDaImWc8Rx6pxsiY5sRcD5lYcSmPGTQs_Y',
  authDomain: 'kranch-app.firebaseapp.com',
  projectId: 'kranch-app',
  storageBucket: 'kranch-app.firebasestorage.app',
  messagingSenderId: '955979952006',
  appId: '1:955979952006:web:23c3c7638887c013df8607'
};

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const params = new URLSearchParams(location.search);
if (params.get('cloud') === '1') ls.set('kc_on', '1');
if (params.get('cloud') === '0') ls.set('kc_on', '0');
const savedOn = ls.get('kc_on');
const ON = savedOn === null ? DEFAULT_ON : savedOn === '1';

// لو الوضع مقفول مش بنحمّل Firebase خالص (توفير في النت والاستهلاك)
window.KCloud = { ok: false, on: ON, send: async () => false, openOrders() {} };
if (ON) start().catch(err => console.error('KCloud:', err));

async function start() {
  const [A, Au, F] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js')
  ]);
  const app = A.initializeApp(firebaseConfig);
  const auth = Au.getAuth(app);
  let db;
  try {
    db = F.initializeFirestore(app, {
      localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() })
    });
  } catch (e) {
    db = F.getFirestore(app);
  }

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const toEn = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  // ===== الشكل =====
  const css = `
.kc-ov{display:none;position:fixed;inset:0;z-index:4200;background:rgba(0,0,0,.6);align-items:center;justify-content:center;padding:16px}
.kc-ov.open{display:flex}
.kc-card{position:relative;width:100%;max-width:420px;max-height:92vh;overflow-y:auto;background:var(--card);color:var(--text);border-radius:22px;padding:26px 18px 18px;border-top:6px solid #f97316;box-shadow:0 20px 50px rgba(0,0,0,.4)}
.kc-x{position:absolute;top:10px;left:10px;width:36px;height:36px;border-radius:50%;border:none;background:var(--chip);color:var(--text);font-weight:900;cursor:pointer}
.kc-h{font-size:1.35rem;font-weight:900;color:#ea580c;text-align:center;margin-bottom:10px}
.kc-note{text-align:center;font-weight:700;font-size:.9rem;color:var(--sub);margin-bottom:10px;line-height:1.6}
.kc-tabs{display:flex;gap:8px;margin-bottom:12px}
.kc-tab{flex:1;padding:10px;border-radius:12px;border:2px solid var(--line);background:var(--chip);color:var(--text);font:900 .95rem Cairo,sans-serif;cursor:pointer}
.kc-tab.on{background:#f97316;border-color:#f97316;color:#fff}
.kc-card input,.kc-card select,.kc-card textarea,.kc-page input,.kc-page select,.kc-page textarea{display:block;width:100%;padding:13px;margin-bottom:10px;border:1px solid var(--line);border-radius:10px;font:1rem Cairo,sans-serif;background:var(--chip);color:var(--text)}
.kc-btn{display:block;width:100%;border:none;border-radius:12px;padding:14px;background:#f97316;color:#fff;font:900 1.05rem Cairo,sans-serif;cursor:pointer}
.kc-btn:disabled{background:#9ca3af;cursor:not-allowed}
.kc-btn.sec{background:var(--chip);color:var(--text);margin-top:8px}
.kc-btn.wa{background:#16a34a;margin-top:8px}
.kc-link{display:block;width:100%;text-align:center;margin-top:10px;color:#ea580c;font:700 .9rem Cairo,sans-serif;cursor:pointer;background:none;border:none}
.kc-msg{min-height:1.2em;text-align:center;font-weight:700;font-size:.88rem;margin-bottom:8px;color:#dc2626}
.kc-msg.ok{color:#16a34a}
.kc-who{text-align:center;font-weight:700;font-size:.85rem;color:var(--sub);margin-bottom:12px;word-break:break-all}
.kc-sec{font-weight:900;font-size:1.05rem;color:#ea580c;margin:16px 0 8px;padding-top:12px;border-top:1px solid var(--line)}
.kc-lb{display:block;font-weight:700;font-size:.82rem;color:var(--sub);margin:0 2px 4px}
.kc-card textarea,.kc-page textarea{height:80px;resize:none}
.kc-card input[readonly],.kc-page input[readonly]{opacity:.7}
body.kc-tabs{padding-bottom:215px}
body.kc-tabs #cart-bar-container{bottom:58px}
body.kc-tabs #ck-toast{bottom:240px}
body.kc-away .top,body.kc-away .hero,body.kc-away #main-nav,body.kc-away #search-box,body.kc-away #sec-reorder,body.kc-away #sections,body.kc-away .footer,body.kc-away #closed-bar,body.kc-away #cart-bar-container{display:none!important}
#kc-tabbar{position:fixed;bottom:0;left:0;right:0;height:58px;z-index:1150;display:flex;background:var(--card);border-top:2px solid #f97316}
.kc-tab-b{flex:1;border:none;background:none;color:var(--sub);font-family:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}
.kc-tab-b span{font-size:1.35rem;line-height:1}
.kc-tab-b b{font-size:.78rem;font-weight:900}
.kc-tab-b.on{color:#ea580c}
.kc-page{display:none;max-width:576px;margin:0 auto;padding:14px 14px 0}
.kc-page.on{display:block}
.kc-pt{font-weight:900;font-size:1.5rem;color:#ea580c;text-align:center;margin:6px 0 14px}
.kc-guest{text-align:center}
.kc-guest p{font-weight:700;color:var(--sub);margin-bottom:12px;line-height:1.6}
.kc-sec.first{border-top:none;margin-top:4px;padding-top:0}
.kc-pw{position:relative}
.kc-pw input{padding-left:48px}
.kc-eye{position:absolute;left:6px;top:5px;width:40px;height:40px;border:none;background:none;font-size:1.25rem;cursor:pointer}
.kc-chk{align-items:center;gap:8px;font-weight:700;font-size:.9rem;margin:-2px 0 10px}
.kc-chk input{width:auto;margin:0}
.kc-ord{border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:10px}
.kc-ord-top{display:flex;justify-content:space-between;font-weight:700;font-size:.82rem;color:var(--sub)}
.kc-ord-items{font-weight:700;font-size:.9rem;margin:8px 0}
.kc-ord-tot{font-weight:900;color:#ea580c}
.kc-badge{display:inline-block;color:#fff;font-weight:900;font-size:.88rem;padding:5px 12px;border-radius:20px}
.kc-bar{display:flex;gap:4px;margin-top:10px}
.kc-bar i{flex:1;height:6px;border-radius:3px;background:var(--line)}
.kc-bar i.on{background:#f97316}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const holder = document.createElement('div');
  holder.innerHTML = `
<div id="kc-auth" class="kc-ov"><div class="kc-card">
  <button class="kc-x" id="kc-auth-x" type="button">✕</button>
  <div class="kc-h">حسابك في Kرانش</div>
  <p class="kc-note" id="kc-auth-note"></p>
  <div class="kc-tabs"><button class="kc-tab on" id="kc-t-in" type="button">دخول</button><button class="kc-tab" id="kc-t-up" type="button">حساب جديد</button></div>
  <div id="kc-up-fields" style="display:none">
    <input id="kc-name" placeholder="الاسم بالكامل" autocomplete="name">
    <input id="kc-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="رقم الموبايل" autocomplete="tel">
  </div>
  <input id="kc-email" type="email" placeholder="الإيميل" autocomplete="email" dir="ltr">
  <div class="kc-pw"><input id="kc-pass" type="password" placeholder="الباسورد (6 حروف أو أرقام على الأقل)" autocomplete="current-password" dir="ltr"><button class="kc-eye" id="kc-eye" type="button" aria-label="إظهار الباسورد">👁</button></div>
  <div class="kc-msg" id="kc-msg"></div>
  <button class="kc-btn" id="kc-go" type="button">دخول</button>
  <button class="kc-link" id="kc-forgot" type="button">نسيت الباسورد؟</button>
</div></div>
<section id="kc-page-orders" class="kc-page">
  <div class="kc-pt">طلباتي</div>
  <div id="kc-ord-guest" class="card kc-guest"><p>سجّل دخولك عشان تتابع طلباتك الحالية والسابقة.</p><button class="kc-btn" type="button" data-login>تسجيل الدخول / حساب جديد</button></div>
  <div id="kc-ord-body"><div id="kc-list"></div></div>
</section>
<section id="kc-page-account" class="kc-page">
  <div class="kc-pt">حسابي</div>
  <div id="kc-acc-guest" class="card kc-guest"><p>سجّل دخولك عشان تشوف بياناتك وتحفظ عنوانك.</p><button class="kc-btn" type="button" data-login>تسجيل الدخول / حساب جديد</button></div>
  <div id="kc-acc-body">
    <div class="card">
      <div class="kc-who" id="kc-role"></div>
      <label class="kc-lb">الاسم</label><input id="kc-p-name" autocomplete="name">
      <label class="kc-lb">الإيميل</label><input id="kc-p-email" readonly dir="ltr">
      <label class="kc-lb">رقم الموبايل</label><input id="kc-p-phone" type="tel" inputmode="numeric" maxlength="11" dir="ltr">
      <label class="kc-lb">رقم إضافي (اختياري) — نتواصل معاك عليه لو موبايلك مقفول</label><input id="kc-p-phone2" type="tel" inputmode="numeric" maxlength="11" dir="ltr">
      <div class="kc-msg" id="kc-p-msg"></div>
      <button class="kc-btn" id="kc-p-save" type="button">حفظ البيانات</button>
    </div>
    <div class="card">
      <div class="kc-sec first">عنواني المحفوظ</div>
      <select id="kc-a-area"></select>
      <textarea id="kc-a-addr" placeholder="العنوان بالتفصيل"></textarea>
      <div class="kc-msg" id="kc-a-msg"></div>
      <button class="kc-btn" id="kc-a-save" type="button">حفظ العنوان</button>
    </div>
    <button class="kc-btn sec" id="kc-logout" type="button" style="margin-bottom:10px">تسجيل الخروج</button>
  </div>
</section>
<nav id="kc-tabbar">
  <button class="kc-tab-b on" data-p="menu" type="button"><span>🍽️</span><b>المنيو</b></button>
  <button class="kc-tab-b" data-p="orders" type="button"><span>🧾</span><b>طلباتي</b></button>
  <button class="kc-tab-b" data-p="account" type="button"><span>👤</span><b>حسابي</b></button>
</nav>
<div id="kc-fb" class="kc-ov"><div class="kc-card">
  <div class="kc-h" id="kc-fb-h"></div>
  <p class="kc-note" id="kc-fb-t"></p>
  <button class="kc-btn wa" id="kc-fb-wa" type="button">ابعت الطلب على واتساب</button>
  <button class="kc-btn sec" id="kc-fb-ord" type="button">شوف طلباتك</button>
  <button class="kc-btn sec" id="kc-fb-x" type="button">إغلاق</button>
</div></div>`;
  document.body.appendChild(holder);
  document.body.classList.add('kc-tabs');
  // خانة "حفظ العنوان" تحت خانة العنوان في شاشة مراجعة الطلب
  const ta = document.getElementById('user-addr');
  const aSel = document.getElementById('user-area');
  if (ta) ta.addEventListener('input', () => syncAddrRow());
  if (aSel) aSel.addEventListener('change', () => syncAddrRow());
  if (ta) ta.insertAdjacentHTML('afterend', '<label class="kc-chk" id="kc-save-addr-row" style="display:none"><input type="checkbox" id="kc-save-addr"><span id="kc-save-addr-t"></span></label>');

  // ===== حالة =====
  let profile = null, mode = 'in', loginResolve = null, unsub = null;

  const ERR = {
    'auth/email-already-in-use': 'الإيميل ده مسجّل قبل كده، جرّب تدخل.',
    'auth/invalid-email': 'الإيميل مش مكتوب صح.',
    'auth/weak-password': 'الباسورد ضعيف، اكتب 6 حروف أو أرقام على الأقل.',
    'auth/invalid-credential': 'الإيميل أو الباسورد غلط.',
    'auth/user-not-found': 'الإيميل أو الباسورد غلط.',
    'auth/wrong-password': 'الإيميل أو الباسورد غلط.',
    'auth/too-many-requests': 'محاولات كتير، استنى شوية وجرّب تاني.',
    'auth/network-request-failed': 'مفيش إنترنت، جرّب تاني.',
    'auth/operation-not-allowed': 'تسجيل الدخول بالإيميل مش مفعّل في Firebase (Authentication ← Sign-in method).',
    'auth/unauthorized-domain': 'دومين الموقع مش مضاف في Firebase (Authorized domains).',
    'auth/invalid-api-key': 'مفتاح Firebase غلط.',
    'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'مفتاح Firebase غلط.'
  };

  function msg(t, ok) {
    const e = $('kc-msg');
    e.textContent = t || '';
    e.className = 'kc-msg' + (ok ? ' ok' : '');
  }
  function setMode(m) {
    mode = m;
    $('kc-t-in').classList.toggle('on', m === 'in');
    $('kc-t-up').classList.toggle('on', m === 'up');
    $('kc-up-fields').style.display = m === 'up' ? 'block' : 'none';
    $('kc-go').textContent = m === 'up' ? 'إنشاء الحساب' : 'دخول';
    $('kc-pass').setAttribute('autocomplete', m === 'up' ? 'new-password' : 'current-password');
    msg('');
  }
  function openAuth(note) {
    $('kc-auth-note').textContent = note || '';
    $('kc-pass').type = 'password';
    $('kc-eye').textContent = '👁';
    setMode(ls.get('kc_had') === '1' ? 'in' : 'up');
    $('kc-auth').classList.add('open');
  }
  function closeAuth(ok) {
    $('kc-auth').classList.remove('open');
    if (loginResolve) { const r = loginResolve; loginResolve = null; r(!!ok); }
  }
  function askLogin(note) {
    return new Promise(res => { loginResolve = res; openAuth(note); });
  }

  async function go() {
    const email = $('kc-email').value.trim();
    const pass = $('kc-pass').value;
    if (!email || !pass) { msg('اكتب الإيميل والباسورد.'); return; }
    const b = $('kc-go');
    b.disabled = true;
    msg('');
    try {
      if (mode === 'up') {
        const name = $('kc-name').value.trim();
        const phone = toEn($('kc-phone').value).replace(/\D/g, '');
        if (name.length < 2) throw { text: 'اكتب اسمك.' };
        if (!/^01[0125][0-9]{8}$/.test(phone)) throw { text: 'رقم الموبايل غير صحيح.' };
        if (pass.length < 6) throw { code: 'auth/weak-password' };
        ls.set('kc_pending', JSON.stringify({ name, phone }));
        await Au.createUserWithEmailAndPassword(auth, email, pass);
      } else {
        await Au.signInWithEmailAndPassword(auth, email, pass);
      }
      ls.set('kc_had', '1');
      closeAuth(true);
    } catch (e) {
      console.error('KCloud auth:', e);
      msg(e.text || ERR[e.code] || ('حصلت مشكلة، جرّب تاني. (' + (e.code || e.message || 'unknown') + ')'));
    }
    b.disabled = false;
  }

  // ===== البروفايل =====
  async function loadProfile(u) {
    try {
      const ref = F.doc(db, 'users', u.uid);
      let snap = await F.getDoc(ref);
      if (!snap.exists()) {
        let p = {};
        try { p = JSON.parse(ls.get('kc_pending') || '{}'); } catch (e) {}
        await F.setDoc(ref, {
          name: p.name || (u.email || '').split('@')[0],
          phone: p.phone || '',
          email: u.email || '',
          role: 'customer',
          points: 0,
          totalSpent: 0,
          ordersCount: 0,
          createdAt: F.serverTimestamp()
        });
        snap = await F.getDoc(ref);
      }
      ls.set('kc_pending', '');
      profile = snap.data();
      fillForm();
      renderWho();
    } catch (e) {
      console.error('KCloud profile:', e);
      if (typeof window.toast === 'function') window.toast('تعذّر حفظ بيانات الحساب (' + (e.code || 'error') + ')');
    }
  }
  // يملا نموذج الطلب من بيانات الحساب (الاسم والموبايل والعنوان المحفوظ)
  function fillForm(force) {
    if (!profile) return;
    const set = (id, v, ev) => {
      const el = document.getElementById(id);
      if (el && v && (force || !el.value)) { el.value = v; el.dispatchEvent(new Event(ev)); }
    };
    set('user-name', profile.name, 'input');
    set('user-phone', profile.phone, 'input');
    const sel = document.getElementById('user-area');
    if (sel && profile.area && (force || !sel.value)) {
      const o = Array.from(sel.options).find(x => x.textContent === profile.area);
      if (o) { sel.value = o.value; sel.dispatchEvent(new Event('change')); }
    }
    set('user-addr', profile.addr, 'input');
    if (typeof window.validate === 'function') window.validate();
  }
  const ROLE = { admin: 'أدمن', manager: 'مدير', delivery: 'دليفري' };
  function fillAccount() {
    const u = auth.currentUser;
    if (!u) return;
    $('kc-p-email').value = u.email || '';
    if (!profile) return;
    $('kc-p-name').value = profile.name || '';
    $('kc-p-phone').value = profile.phone || '';
    $('kc-p-phone2').value = profile.phone2 || '';
    $('kc-a-addr').value = profile.addr || '';
    const sel = $('kc-a-area');
    sel.value = profile.area || '';
    if (sel.selectedIndex < 0) sel.value = '';
    $('kc-role').textContent = ROLE[profile.role] ? 'دورك: ' + ROLE[profile.role] : '';
  }
  function buildAreas() {
    const src = document.getElementById('user-area'), sel = $('kc-a-area');
    if (!src || sel.options.length) return;
    sel.innerHTML = '<option value="">اختر المنطقة</option>' +
      Array.from(src.options).filter(o => o.value !== '').map(o => '<option value="' + esc(o.textContent) + '">' + esc(o.textContent) + '</option>').join('');
  }
  function syncAddrRow() {
    const row = $('kc-save-addr-row');
    if (!row) return;
    const sel = document.getElementById('user-area'), ta = document.getElementById('user-addr');
    const area = sel && sel.value !== '' && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].textContent : '';
    const addr = ta ? ta.value.trim() : '';
    const saved = !!(profile && profile.addr);
    const same = saved && addr === (profile.addr || '') && area === (profile.area || '');
    const show = !!auth.currentUser && addr.length >= 5 && !!area && !same;
    row.style.display = show ? 'flex' : 'none';
    $('kc-save-addr-t').textContent = saved ? 'تحديث عنواني المحفوظ بالعنوان الجديد' : 'حفظ العنوان لطلباتي القادمة';
    if (!show) $('kc-save-addr').checked = false;
  }
  function renderWho() { fillAccount(); syncAddrRow(); }
  const note = (id) => (t, ok) => { const e = $(id); e.textContent = t || ''; e.className = 'kc-msg' + (ok ? ' ok' : ''); };
  const pmsg = note('kc-p-msg'), amsg = note('kc-a-msg');
  const PHONE_RE = /^01[0125][0-9]{8}$/;
  async function saveProfile() {
    const name = $('kc-p-name').value.trim();
    const phone = toEn($('kc-p-phone').value).replace(/\D/g, '');
    const phone2 = toEn($('kc-p-phone2').value).replace(/\D/g, '');
    if (name.length < 2) { pmsg('اكتب اسمك.'); return; }
    if (!PHONE_RE.test(phone)) { pmsg('رقم الموبايل غير صحيح.'); return; }
    if (phone2 && !PHONE_RE.test(phone2)) { pmsg('الرقم الإضافي غير صحيح.'); return; }
    if (phone2 && phone2 === phone) { pmsg('الرقم الإضافي لازم يكون غير الرقم الأساسي.'); return; }
    const b = $('kc-p-save'); b.disabled = true; pmsg('');
    try {
      await F.updateDoc(F.doc(db, 'users', auth.currentUser.uid), { name, phone, phone2 });
      profile = Object.assign({}, profile, { name, phone, phone2 });
      pmsg('تم حفظ بياناتك ✅', true);
      fillForm(true);
    } catch (e) {
      console.error('KCloud saveProfile:', e);
      pmsg('مقدرناش نحفظ بياناتك (' + (e.code || 'error') + ')');
    }
    b.disabled = false;
  }
  async function saveAddress() {
    const area = $('kc-a-area').value, addr = $('kc-a-addr').value.trim();
    if (!area) { amsg('اختار المنطقة.'); return; }
    if (addr.length < 5) { amsg('اكتب العنوان بالتفصيل.'); return; }
    const b = $('kc-a-save'); b.disabled = true; amsg('');
    try {
      await F.updateDoc(F.doc(db, 'users', auth.currentUser.uid), { area, addr });
      profile = Object.assign({}, profile, { area, addr });
      amsg('تم حفظ العنوان ✅', true);
      fillForm(true);
      syncAddrRow();
    } catch (e) {
      console.error('KCloud saveAddress:', e);
      amsg('مقدرناش نحفظ العنوان (' + (e.code || 'error') + ')');
    }
    b.disabled = false;
  }

  // ===== الصفحات: المنيو / طلباتي / حسابي =====
  let page = 'menu', menuY = 0;
  function renderGate() {
    const on = !!auth.currentUser;
    $('kc-acc-guest').style.display = on ? 'none' : 'block';
    $('kc-acc-body').style.display = on ? 'block' : 'none';
    $('kc-ord-guest').style.display = on ? 'none' : 'block';
    $('kc-ord-body').style.display = on ? 'block' : 'none';
  }
  function showPage(p) {
    if (page === 'menu' && p !== 'menu') menuY = window.pageYOffset;
    page = p;
    if (unsub) { unsub(); unsub = null; }
    document.body.classList.toggle('kc-away', p !== 'menu');
    $('kc-page-orders').classList.toggle('on', p === 'orders');
    $('kc-page-account').classList.toggle('on', p === 'account');
    document.querySelectorAll('.kc-tab-b').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    renderGate();
    if (p === 'orders') startOrders();
    if (p === 'account') { buildAreas(); fillAccount(); pmsg(''); amsg(''); }
    window.scrollTo(0, p === 'menu' ? menuY : 0);
  }
  renderGate();

  Au.onAuthStateChanged(auth, u => {
    profile = null;
    renderGate();
    syncAddrRow();
    if (u) {
      loadProfile(u);
      if (page === 'orders') startOrders();
    } else {
      if (unsub) { unsub(); unsub = null; }
      renderWho();
    }
  });

  // ===== طلباتك =====
  const ST = {
    new: ['تم إرسال طلبك', '#2563eb'],
    preparing: ['قيد التجهيز 👨‍🍳', '#d97706'],
    ready: ['جاهز', '#7c3aed'],
    with_delivery: ['مع الدليفري وقادم إليك 🛵', '#ea580c'],
    delivered: ['تم التسليم ✅', '#16a34a'],
    cancelled: ['ملغي ❌', '#dc2626']
  };
  function fmt(ts) {
    try { return ts.toDate().toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }); }
    catch (e) { return 'الآن'; }
  }
  function orderCard(o) {
    const s = ST[o.status] || ST.new;
    const pick = o.type === 'pick';
    let label = s[0];
    if (o.status === 'ready') label = pick ? 'جاهز للاستلام من الفرع 🏪' : 'جاهز وفي انتظار الدليفري';
    const steps = pick ? 4 : 5;
    const n = ({ new: 1, preparing: 2, ready: 3, with_delivery: 4, delivered: steps })[o.status] || 0;
    const bar = Array.from({ length: steps }, (_, i) => '<i class="' + (i < n ? 'on' : '') + '"></i>').join('');
    let items = (o.items || []).map(i => i.q + 'x ' + i.n).join('، ');
    if (items.length > 130) items = items.slice(0, 130) + '…';
    return '<div class="kc-ord"><div class="kc-ord-top"><span>' + esc(fmt(o.createdAt)) + '</span><span class="kc-ord-tot">' + esc(o.total) + ' LE</span></div>' +
      '<div class="kc-ord-items">' + esc(items) + '</div>' +
      '<span class="kc-badge" style="background:' + s[1] + '">' + esc(label) + '</span>' +
      '<div class="kc-bar">' + bar + '</div></div>';
  }
  function renderOrders(rows) {
    if (!rows.length) {
      $('kc-list').innerHTML = '<p class="kc-note">لسه ما طلبتش من التطبيق.</p>';
      return;
    }
    const cur = rows.filter(o => o.status !== 'delivered' && o.status !== 'cancelled');
    const old = rows.filter(o => o.status === 'delivered' || o.status === 'cancelled');
    let h = '';
    if (cur.length) h += '<div class="kc-sec first">طلبات جارية</div>' + cur.map(orderCard).join('');
    if (old.length) h += '<div class="kc-sec first">طلبات سابقة</div>' + old.map(orderCard).join('');
    $('kc-list').innerHTML = h;
  }
  function startOrders() {
    if (!auth.currentUser) return;
    $('kc-list').innerHTML = '<p class="kc-note">جاري التحميل...</p>';
    // آخر 20 طلب (الأحدث الأول لأن رقم الطلب مبني على الوقت بالعكس). الاستماع شغّال بس وإنت فاتح صفحة طلباتي
    const uq = F.query(F.collection(db, 'orders'), F.where('userId', '==', auth.currentUser.uid), F.limit(20));
    unsub = F.onSnapshot(uq, snap => {
      const rows = [];
      snap.forEach(d => rows.push(d.data()));
      renderOrders(rows);
    }, err => {
      console.error('KCloud orders:', err);
      $('kc-list').innerHTML = '<p class="kc-note">مش قادرين نحمّل طلباتك دلوقتي.</p>';
    });
  }
  function openOrders() { showPage('orders'); }
  function openAccount() { showPage('account'); }

  // ===== إرسال الطلب =====
  function newId(uid) {
    return String(9e12 - Date.now()).padStart(13, '0') + '_' + uid.slice(0, 6) + Math.random().toString(36).slice(2, 6);
  }
  function showFallback(slow) {
    $('kc-fb-h').textContent = slow ? 'الاتصال بطيء' : 'مقدرناش نسجّل طلبك';
    $('kc-fb-t').textContent = slow
      ? 'الطلب ممكن يكون وصل. افتح "طلباتك" وتأكد الأول، ولو مش موجود ابعته على واتساب.'
      : 'حصلت مشكلة. ابعت طلبك على واتساب ومش هيضيع.';
    $('kc-fb-ord').style.display = slow ? 'block' : 'none';
    $('kc-fb').classList.add('open');
  }
  function saveAddrIfAsked(p) {
    const cb = document.getElementById('kc-save-addr');
    if (!cb || !cb.checked || p.type === 'pick' || !p.area || !p.addr || !auth.currentUser) return;
    F.updateDoc(F.doc(db, 'users', auth.currentUser.uid), { area: p.area, addr: p.addr })
      .then(() => { profile = Object.assign({}, profile, { area: p.area, addr: p.addr }); cb.checked = false; syncAddrRow(); })
      .catch(e => console.error('KCloud addr:', e));
  }
  async function send(p) {
    if (!auth.currentUser) {
      const ok = await askLogin('سجّل دخولك عشان نبعت طلبك ونتابعه معاك.');
      if (!ok) return false;
    }
    const u = auth.currentUser;
    if (!u) return false;
    const data = {
      userId: u.uid,
      userName: String(p.name || ''),
      phone: String(p.phone || ''),
      phone2: profile ? String(profile.phone2 || '') : '',
      type: p.type === 'pick' ? 'pick' : 'del',
      area: String(p.area || ''),
      addr: String(p.addr || ''),
      notes: String(p.notes || ''),
      items: (p.items || []).map(i => ({ n: String(i.n), q: Number(i.q), p: Number(i.p), note: String(i.note || ''), cat: String(i.cat || '') })),
      itemsTotal: Number(p.itemsTotal) || 0,
      discount: Number(p.discount) || 0,
      fee: Number(p.fee) || 0,
      total: Number(p.total) || 0,
      status: 'new',
      deliveryId: '',
      createdAt: F.serverTimestamp(),
      updatedAt: F.serverTimestamp()
    };
    try {
      const wait = new Promise(r => setTimeout(() => r('slow'), 15000));
      const res = await Promise.race([F.setDoc(F.doc(db, 'orders', newId(u.uid)), data).then(() => 'ok'), wait]);
      if (res === 'slow') { showFallback(true); return false; }
      saveAddrIfAsked(p);
      return true;
    } catch (e) {
      console.error('KCloud send:', e);
      showFallback(false);
      return false;
    }
  }

  // ===== ربط الأزرار =====
  $('kc-t-in').onclick = () => setMode('in');
  $('kc-t-up').onclick = () => setMode('up');
  $('kc-go').onclick = go;
  ['kc-name', 'kc-phone', 'kc-email', 'kc-pass'].forEach(id => {
    $(id).addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  });
  $('kc-auth-x').onclick = () => closeAuth(false);
  $('kc-forgot').onclick = async () => {
    const email = $('kc-email').value.trim();
    if (!email) { msg('اكتب إيميلك فوق الأول وبعدين دوس "نسيت الباسورد".'); return; }
    try {
      await Au.sendPasswordResetEmail(auth, email);
      msg('بعتنا لك رابط تغيير الباسورد على إيميلك.', true);
    } catch (e) {
      msg(ERR[e.code] || 'حصلت مشكلة، جرّب تاني.');
    }
  };
  document.querySelectorAll('.kc-tab-b').forEach(b => { b.onclick = () => showPage(b.dataset.p); });
  document.querySelectorAll('[data-login]').forEach(b => { b.onclick = () => openAuth(''); });
  $('kc-p-save').onclick = saveProfile;
  $('kc-a-save').onclick = saveAddress;
  $('kc-eye').onclick = () => {
    const i = $('kc-pass'), show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    $('kc-eye').textContent = show ? '🙈' : '👁';
  };
  $('kc-logout').onclick = () => Au.signOut(auth).then(() => showPage('menu'));
  $('kc-fb-x').onclick = () => $('kc-fb').classList.remove('open');
  $('kc-fb-ord').onclick = () => { $('kc-fb').classList.remove('open'); openOrders(); };
  $('kc-fb-wa').onclick = () => {
    $('kc-fb').classList.remove('open');
    if (typeof window.sendWA === 'function') window.sendWA();
  };

  window.KCloud.send = send;
  window.KCloud.openOrders = openOrders;
  window.KCloud.openAccount = openAccount;
  window.KCloud.loggedIn = () => !!auth.currentUser;
  window.KCloud.login = () => askLogin('سجّل دخولك عشان نبعت طلبك ونتابعه معاك.');
  window.KCloud.ok = true;
}
