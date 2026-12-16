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
body.kc-hastabs{padding-bottom:215px}
body.kc-hastabs #cart-bar-container{bottom:58px}
body.kc-hastabs #ck-toast{bottom:240px}
.kc-tab-b[hidden]{display:none}
.kc-prof{text-align:center}
.kc-av{width:80px;height:80px;border-radius:50%;background:linear-gradient(135deg,#fb923c,#ea580c);color:#fff;font-weight:900;font-size:2.2rem;display:flex;align-items:center;justify-content:center;margin:4px auto 10px;box-shadow:0 6px 16px rgba(234,88,12,.35)}
.kc-pn{font-weight:900;font-size:1.3rem}
.kc-pe{color:var(--sub);font-weight:700;font-size:.85rem;word-break:break-all;margin-top:2px}
.kc-rowh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.kc-rowh b{color:#ea580c;font-size:1.05rem}
.kc-edit{border:none;background:var(--chip);color:var(--text);font:900 .82rem Cairo,sans-serif;padding:7px 14px;border-radius:20px;cursor:pointer}
.kc-row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line);font-weight:700;font-size:.92rem}
.kc-row span{color:var(--sub);flex:0 0 auto}
.kc-row b{text-align:left;word-break:break-word}
.kc-row b.empty{color:var(--sub)}
.kc-cnt{display:inline-block;min-width:20px;padding:0 6px;border-radius:10px;background:#dc2626;color:#fff;font-size:.72rem;font-style:normal}
.kc-seg{display:flex;gap:8px;margin-bottom:12px}
.kc-seg button{flex:1;padding:10px;border-radius:12px;border:2px solid var(--line);background:var(--chip);color:var(--text);font:900 .92rem Cairo,sans-serif;cursor:pointer}
.kc-seg button.on{background:#f97316;border-color:#f97316;color:#fff}
.kc-mo{border:2px solid var(--line);border-radius:16px;padding:12px;margin-bottom:12px;background:var(--card)}
.kc-mo.new{border-color:#dc2626;animation:kcnew 1.2s ease-in-out infinite}
@keyframes kcnew{50%{box-shadow:0 0 0 6px rgba(220,38,38,.25)}}
.kc-mo-top{display:flex;justify-content:space-between;align-items:center;font-weight:900;font-size:.85rem;color:var(--sub)}
.kc-mo-name{font-weight:900;font-size:1.1rem;margin:6px 0}
.kc-mo a.kc-tel{display:inline-block;margin:2px 0 2px 6px;padding:5px 12px;border-radius:20px;background:#16a34a;color:#fff;font-weight:900;font-size:.88rem;text-decoration:none;direction:ltr}
.kc-mo-addr{font-weight:700;font-size:.92rem;margin:6px 0}
.kc-mo-it{font-weight:700;font-size:.92rem;margin:6px 0;line-height:1.7}
.kc-mo-it small{display:block;color:#dc2626}
.kc-mo-act{display:flex;gap:8px;margin-top:10px}
.kc-mo-act button{flex:1;border:none;border-radius:12px;padding:13px;font:900 1rem Cairo,sans-serif;color:#fff;background:#f97316;cursor:pointer}
.kc-mo-act button.x{flex:0 0 auto;background:var(--chip);color:#dc2626;padding:13px 16px}
@media(prefers-reduced-motion:reduce){.kc-mo.new{animation:none}}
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
    <div class="card kc-prof">
      <div class="kc-av" id="kc-av">؟</div>
      <div class="kc-pn" id="kc-pn"></div>
      <div class="kc-pe" id="kc-pe"></div>
      <div class="kc-who" id="kc-role" style="margin:6px 0 0"></div>
    </div>
    <div class="card">
      <div class="kc-rowh"><b>بياناتي</b><button class="kc-edit" id="kc-ed-p" type="button">✏️ تعديل</button></div>
      <div class="kc-row"><span>الاسم</span><b id="kc-v-name"></b></div>
      <div class="kc-row"><span>الإيميل</span><b id="kc-v-email" dir="ltr"></b></div>
      <div class="kc-row"><span>رقم الموبايل</span><b id="kc-v-phone" dir="ltr"></b></div>
      <div class="kc-row"><span>رقم إضافي</span><b id="kc-v-phone2" dir="ltr"></b></div>
    </div>
    <div class="card">
      <div class="kc-rowh"><b>عنواني المحفوظ</b><button class="kc-edit" id="kc-ed-a" type="button">✏️ تعديل</button></div>
      <div class="kc-row"><span>المنطقة</span><b id="kc-v-area"></b></div>
      <div class="kc-row"><span>العنوان</span><b id="kc-v-addr"></b></div>
    </div>
    <button class="kc-btn sec" id="kc-logout" type="button" style="margin-bottom:10px">تسجيل الخروج</button>
  </div>
</section>
<section id="kc-page-manage" class="kc-page">
  <div class="kc-pt">إدارة الطلبات</div>
  <button class="kc-btn" id="kc-shift" type="button" style="margin-bottom:12px">🔔 ابدأ الوردية (تفعيل الصوت)</button>
  <div class="kc-seg"><button class="on" id="kc-seg-cur" type="button">الطلبات الحالية</button><button id="kc-seg-done" type="button">المنتهية</button></div>
  <div id="kc-mg-list"></div>
</section>
<nav id="kc-tabbar">
  <button class="kc-tab-b" id="kc-tb-manage" data-p="manage" type="button" hidden><span>🛎️</span><b>الطلبات <i class="kc-cnt" id="kc-cnt" style="display:none">0</i></b></button>
  <button class="kc-tab-b on" data-p="menu" type="button"><span>🍽️</span><b>المنيو</b></button>
  <button class="kc-tab-b" data-p="orders" type="button"><span>🧾</span><b>طلباتي</b></button>
  <button class="kc-tab-b" data-p="account" type="button"><span>👤</span><b>حسابي</b></button>
</nav>
<div id="kc-ed-pm" class="kc-ov"><div class="kc-card">
  <button class="kc-x" id="kc-ed-px" type="button">✕</button>
  <div class="kc-h">تعديل بياناتي</div>
  <label class="kc-lb">الاسم</label><input id="kc-p-name" autocomplete="name">
  <label class="kc-lb">رقم الموبايل</label><input id="kc-p-phone" type="tel" inputmode="numeric" maxlength="11" dir="ltr">
  <label class="kc-lb">رقم إضافي (اختياري) — نتواصل معاك عليه لو موبايلك مقفول</label><input id="kc-p-phone2" type="tel" inputmode="numeric" maxlength="11" dir="ltr">
  <div class="kc-msg" id="kc-p-msg"></div>
  <button class="kc-btn" id="kc-p-save" type="button">حفظ</button>
  <button class="kc-btn sec" id="kc-p-cancel" type="button">إلغاء</button>
</div></div>
<div id="kc-ed-am" class="kc-ov"><div class="kc-card">
  <button class="kc-x" id="kc-ed-ax" type="button">✕</button>
  <div class="kc-h">تعديل عنواني المحفوظ</div>
  <label class="kc-lb">المنطقة</label><select id="kc-a-area"></select>
  <label class="kc-lb">العنوان بالتفصيل</label><textarea id="kc-a-addr" placeholder="العنوان بالتفصيل"></textarea>
  <div class="kc-msg" id="kc-a-msg"></div>
  <button class="kc-btn" id="kc-a-save" type="button">حفظ</button>
  <button class="kc-btn sec" id="kc-a-cancel" type="button">إلغاء</button>
</div></div>
<div id="kc-fb" class="kc-ov"><div class="kc-card">
  <div class="kc-h" id="kc-fb-h"></div>
  <p class="kc-note" id="kc-fb-t"></p>
  <button class="kc-btn wa" id="kc-fb-wa" type="button">ابعت الطلب على واتساب</button>
  <button class="kc-btn sec" id="kc-fb-ord" type="button">شوف طلباتك</button>
  <button class="kc-btn sec" id="kc-fb-x" type="button">إغلاق</button>
</div></div>`;
  document.body.appendChild(holder);
  document.body.classList.add('kc-hastabs');
  // خانة "حفظ العنوان" تحت خانة العنوان في شاشة مراجعة الطلب
  const ta = document.getElementById('user-addr');
  const aSel = document.getElementById('user-area');
  if (ta) ta.addEventListener('input', () => syncAddrRow());
  if (aSel) aSel.addEventListener('change', () => syncAddrRow());
  if (ta) ta.insertAdjacentHTML('afterend', '<label class="kc-chk" id="kc-save-addr-row" style="display:none"><input type="checkbox" id="kc-save-addr"><span id="kc-save-addr-t"></span></label>');

  // ===== حالة =====
  let profile = null, mode = 'in', loginResolve = null, unsub = null;
  let mgUnsub = null, mgSeg = 'cur', mgReady = false, mgRows = [], mgSeen = new Set(), mgRing = null, ac = null, wake = null, autoOpened = false;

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
      applyRole();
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
    const p = profile || {};
    const name = String(p.name || '').trim();
    $('kc-av').textContent = (name[0] || (u.email || '?')[0] || '?').toUpperCase();
    $('kc-pn').textContent = name || 'حسابي';
    $('kc-pe').textContent = u.email || '';
    $('kc-role').textContent = ROLE[p.role] ? 'دورك: ' + ROLE[p.role] : '';
    const v = (id, t) => { const e = $(id); e.textContent = t || 'غير مضاف'; e.classList.toggle('empty', !t); };
    v('kc-v-name', p.name); v('kc-v-email', u.email); v('kc-v-phone', p.phone); v('kc-v-phone2', p.phone2);
    v('kc-v-area', p.area); v('kc-v-addr', p.addr);
    // نفس القيم داخل نوافذ التعديل
    $('kc-p-name').value = p.name || '';
    $('kc-p-phone').value = p.phone || '';
    $('kc-p-phone2').value = p.phone2 || '';
    $('kc-a-addr').value = p.addr || '';
    const sel = $('kc-a-area');
    sel.value = p.area || '';
    if (sel.selectedIndex < 0) sel.value = '';
  }
  function openEdit(which) {
    buildAreas(); fillAccount(); pmsg(''); amsg('');
    $(which === 'p' ? 'kc-ed-pm' : 'kc-ed-am').classList.add('open');
  }
  function closeEdit() { $('kc-ed-pm').classList.remove('open'); $('kc-ed-am').classList.remove('open'); }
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
      fillForm(true);
      fillAccount();
      closeEdit();
      if (typeof window.toast === 'function') window.toast('تم حفظ بياناتك ✅');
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
      fillForm(true);
      syncAddrRow();
      fillAccount();
      closeEdit();
      if (typeof window.toast === 'function') window.toast('تم حفظ العنوان ✅');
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
    $('kc-page-manage').classList.toggle('on', p === 'manage');
    document.querySelectorAll('.kc-tab-b').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    renderGate();
    if (p === 'orders') startOrders();
    if (p === 'account') { buildAreas(); fillAccount(); pmsg(''); amsg(''); }
    if (p === 'manage') mgSegSet(mgSeg);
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
      applyRole();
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
    if (o.status === 'ready') label = pick ? 'جاهز للاستلام من الفرع 🏪' : 'جاهز وسيخرج للتوصيل الآن';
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

  // ===== شاشة المدير (بتظهر لحساب مدير أو أدمن بس) =====
  const isStaff = () => !!profile && (profile.role === 'manager' || profile.role === 'admin');
  function applyRole() {
    const staff = isStaff();
    $('kc-tb-manage').hidden = !staff;
    if (staff) {
      mgStart();
      if (profile.role === 'manager' && !autoOpened) { autoOpened = true; showPage('manage'); }
    } else {
      mgStop();
      if (page === 'manage') showPage('menu');
    }
  }
  function mgAction(o) {
    if (o.status === 'new') return ['preparing', 'بدء التجهيز 👨‍🍳'];
    if (o.status === 'preparing') return ['ready', 'الطلب جاهز'];
    if (o.status === 'ready') return o.type === 'pick' ? ['delivered', 'تم التسليم للعميل ✅'] : ['with_delivery', 'خرج للتوصيل 🛵'];
    if (o.status === 'with_delivery') return ['delivered', 'تم التسليم ✅'];
    return null;
  }
  const tel = n => (n ? '<a class="kc-tel" href="tel:' + esc(n) + '">📞 ' + esc(n) + '</a>' : '');
  function mgCard(o) {
    const s = ST[o.status] || ST.new, act = mgAction(o), pick = o.type === 'pick';
    const items = (o.items || []).map(i => '<div>' + esc(i.q + 'x ' + i.n) + (i.note ? '<small>ملاحظة: ' + esc(i.note) + '</small>' : '') + '</div>').join('');
    const open = o.status !== 'delivered' && o.status !== 'cancelled';
    return '<div class="kc-mo' + (o.status === 'new' ? ' new' : '') + '" data-id="' + esc(o.id) + '">' +
      '<div class="kc-mo-top"><span>' + esc(fmt(o.createdAt)) + '</span><span class="kc-badge" style="background:' + s[1] + '">' + esc(s[0]) + '</span></div>' +
      '<div class="kc-mo-name">' + esc(o.userName || '') + ' · ' + (pick ? 'استلام من الفرع 🏪' : 'توصيل 🛵') + '</div>' +
      '<div>' + tel(o.phone) + tel(o.phone2) + '</div>' +
      (pick ? '' : '<div class="kc-mo-addr">📍 ' + esc(o.area || '') + ' — ' + esc(o.addr || '') + '</div>') +
      '<div class="kc-mo-it">' + items + '</div>' +
      (o.notes ? '<div class="kc-mo-addr" style="color:#dc2626">ملاحظات: ' + esc(o.notes) + '</div>' : '') +
      '<div class="kc-ord-tot" style="font-size:1.05rem">' + esc(o.total) + ' LE' + (o.discount ? ' <small>(بعد خصم ' + esc(o.discount) + ')</small>' : '') + '</div>' +
      (open && act ? '<div class="kc-mo-act"><button type="button" data-st="' + act[0] + '">' + act[1] + '</button><button type="button" class="x" data-st="cancelled">إلغاء</button></div>' : '') +
      '</div>';
  }
  function mgRender(rows) {
    rows.sort((a, b) => (b.status === 'new') - (a.status === 'new'));
    mgRows = rows;
    const n = rows.filter(o => o.status === 'new').length, cnt = $('kc-cnt');
    cnt.style.display = n ? 'inline-block' : 'none';
    cnt.textContent = n;
    if (page === 'manage' && mgSeg === 'cur') {
      $('kc-mg-list').innerHTML = rows.length ? rows.map(mgCard).join('') : '<p class="kc-note">مفيش طلبات حالية.</p>';
    }
  }
  function beep() {
    if (ac) {
      try {
        [0, 0.35, 0.7].forEach(t => {
          const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t;
          o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
          o.start(at); o.stop(at + 0.3);
        });
      } catch (e) {}
    }
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  }
  // الاستماع للطلبات الحالية شغّال طول ما المدير داخل (من أي صفحة)، عشان الصوت والعدّاد يشتغلوا
  function mgStart() {
    if (mgUnsub) return;
    mgReady = false; mgSeen = new Set();
    const q = F.query(F.collection(db, 'orders'), F.where('status', 'in', ['new', 'preparing', 'ready', 'with_delivery']), F.limit(50));
    mgUnsub = F.onSnapshot(q, snap => {
      let fresh = 0;
      snap.docChanges().forEach(ch => { if (ch.type === 'added' && mgReady && !mgSeen.has(ch.doc.id)) fresh++; });
      snap.forEach(d => mgSeen.add(d.id));
      if (!snap.metadata.fromCache) mgReady = true;
      const rows = [];
      snap.forEach(d => rows.push(Object.assign({ id: d.id }, d.data())));
      mgRender(rows);
      if (fresh) beep();
    }, err => {
      console.error('KCloud manager:', err);
      if (page === 'manage') $('kc-mg-list').innerHTML = '<p class="kc-note">مش قادرين نحمّل الطلبات (' + esc(err.code || 'error') + ')</p>';
    });
    // تنبيه متكرر كل 20 ثانية طول ما فيه طلب جديد لسه ما اتفتحش
    mgRing = setInterval(() => { if (mgRows.some(o => o.status === 'new')) beep(); }, 20000);
  }
  function mgStop() {
    if (mgUnsub) { mgUnsub(); mgUnsub = null; }
    if (mgRing) { clearInterval(mgRing); mgRing = null; }
    mgRows = [];
    $('kc-cnt').style.display = 'none';
  }
  async function mgDone() {
    $('kc-mg-list').innerHTML = '<p class="kc-note">جاري التحميل...</p>';
    try {
      const snap = await F.getDocs(F.query(F.collection(db, 'orders'), F.where('status', 'in', ['delivered', 'cancelled']), F.limit(30)));
      const rows = [];
      snap.forEach(d => rows.push(Object.assign({ id: d.id }, d.data())));
      $('kc-mg-list').innerHTML = rows.length ? rows.map(mgCard).join('') : '<p class="kc-note">مفيش طلبات منتهية.</p>';
    } catch (e) {
      console.error('KCloud done:', e);
      $('kc-mg-list').innerHTML = '<p class="kc-note">مش قادرين نحمّل الطلبات (' + esc(e.code || 'error') + ')</p>';
    }
  }
  function mgSegSet(s) {
    mgSeg = s;
    $('kc-seg-cur').classList.toggle('on', s === 'cur');
    $('kc-seg-done').classList.toggle('on', s === 'done');
    if (s === 'cur') mgRender(mgRows); else mgDone();
  }
  async function mgSet(id, st) {
    try {
      await F.updateDoc(F.doc(db, 'orders', id), { status: st, updatedAt: F.serverTimestamp() });
      return true;
    } catch (e) {
      console.error('KCloud status:', e);
      alert('مقدرناش نحدّث حالة الطلب (' + (e.code || 'error') + ')');
      return false;
    }
  }
  $('kc-seg-cur').onclick = () => mgSegSet('cur');
  $('kc-seg-done').onclick = () => mgSegSet('done');
  $('kc-mg-list').addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('button[data-st]') : null;
    const card = b && b.closest('.kc-mo');
    if (!b || !card) return;
    if (b.dataset.st === 'cancelled' && !confirm('تأكيد إلغاء الطلب؟')) return;
    b.disabled = true;
    mgSet(card.dataset.id, b.dataset.st).then(ok => { if (!ok) b.disabled = false; });
  });
  $('kc-shift').onclick = async () => {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') await ac.resume(); } catch (e) {}
    try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) {}
    beep();
    $('kc-shift').textContent = '✅ الوردية شغّالة: الصوت مفعّل والشاشة صاحية';
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && wake && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {});
  });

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
  $('kc-ed-p').onclick = () => openEdit('p');
  $('kc-ed-a').onclick = () => openEdit('a');
  ['kc-ed-px', 'kc-p-cancel', 'kc-ed-ax', 'kc-a-cancel'].forEach(id => { $(id).onclick = closeEdit; });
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
