
/* =========================================================
   常量 & 工具
   ========================================================= */
const MONTH_CN = ['一','二','三','四','五','六','七','八','九','十','十一','十二'];
const MONTH_EN = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
const WD_MON = ['一','二','三','四','五','六','日'];
const WD_SUN = ['日','一','二','三','四','五','六'];
const KEY_STORE = 'desk-calendar-v1';

const $ = (s, r) => (r || document).querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function hexToRgb(h){
  h = (h || '#000000').replace('#','');
  if(h.length === 3) h = h.split('').map(c => c + c).join('');
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function rgbToHex(r,g,b){
  return '#' + [r,g,b].map(v => Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
}
function mixHex(a,b,t){
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t, A[2]+(B[2]-A[2])*t);
}
function luminance(h){
  const c = hexToRgb(h).map(v => {
    v /= 255;
    return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
  });
  return 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2];
}

/* =========================================================
   状态
   ========================================================= */
const DEFAULTS = {
  v: 3,
  year: (function(){ const d = new Date(); return d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear(); })(),
  page: 0,                       // 0 = 封面，1..12 = 月份
  orient: 'land',                // land = A4 横版 297×210，port = A4 竖版 210×297
  skin: 'classic',               // 整体款式
  theme: '#e8284a',
  paper: '#f3e7d7',
  mode: 'slant',                 // slant | blend | band | watermark
  sideRule: 'auto',              // auto | left | right
  weekStart: 1,                  // 1 = 周一，0 = 周日
  showLunar: true,
  showFestival: true,
  showJieqi: true,
  showNotes: true,
  showEdge: true,
  photoFit: 'contain',           // contain = 整张照片都放进来（不裁切）；cover = 铺满裁切
  fitInside: false,              // true = 图片不许拖出纸外（不露白）；false = 可拖出纸外，纸上只留纸内部分
  gridStyle: 'tile',
  showGuide: true,               // A4 裁切虚线框（屏幕与打印都显示）
  photoH: 132,                   // 竖版：顶部照片整幅的高度（mm）
  fillBg: true,                  // 竖版整张显示时，照片左右用同一张图柔化填满
  holes: true,                   // 顶部穿线洞（一排圆孔）
  holeD: 5,                      // 孔径（mm）
  holeGap: 28,                   // 孔距：孔中心到孔中心（mm）
  holeY: 10,                     // 孔位：距纸顶（mm）
  holeX: 40,                     // 第一孔中心距左边（mm）
  gridW: 100,                    // 月格宽度（%，相对文字区宽度，可 >100 压到照片上）
  gridH: 100,                    // 月格高度（%，相对可用高度）
  gridLift: 0,                   // 月格整体上移（mm）
  calOp: 94,                     // 月格底色不透明度（%）
  notesH: 22,                    // 备注栏高度（mm，页脚位置）
  notesDx: 0,                    // 备注栏拖动偏移（mm）
  notesDy: 0,
  coverStyle: 'arc',
  coverYear: '',
  coverZodiac: '',
  coverGreet: 'HAPPY NEW YEAR',
  footerText: 'EFFICIENCY IS KEY',
  photos: {},                    // key: 'cover' | 1..12
  cfg: {},                       // key -> {op, zoom, x, y}
  notes: {}                      // 'y-m-d' -> text
};

let S = loadState();

function loadState(){
  try{
    const raw = localStorage.getItem(KEY_STORE);
    if(!raw) return structuredClone(DEFAULTS);
    const obj = JSON.parse(raw);
    const st = Object.assign(structuredClone(DEFAULTS), obj);
    // v1 旧数据：缩放是 100%、平移靠 object-position，看不出移动，迁移到 125%
    if(st.v === 1){
      Object.keys(st.cfg || {}).forEach(k => { if(st.cfg[k].zoom === 100) st.cfg[k].zoom = 125; });
      st.v = 2;
    }
    // v3：改成"整张照片完整显示"，旧的 125% 放大取景会裁掉头脚，统一复位
    if(st.v !== 3){
      st.photoFit = 'contain';
      Object.keys(st.cfg || {}).forEach(k => { st.cfg[k].zoom = 100; st.cfg[k].x = 50; st.cfg[k].y = 50; });
      st.v = 3;
    }
    return st;
  }catch(e){
    return structuredClone(DEFAULTS);
  }
}
let saveTimer = null;
function saveState(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try{ localStorage.setItem(KEY_STORE, JSON.stringify(S)); }
    catch(e){
      try{
        const bare = Object.assign({}, S, {photos:{}});
        localStorage.setItem(KEY_STORE, JSON.stringify(bare));
        toast('图片体积过大，已只保存版式设置（图片仍保留在本次会话中）');
      }catch(_){}
    }
  }, 350);
}
function cfgOf(key){
  if(!S.cfg[key]) S.cfg[key] = {op:100, zoom: baseZoom(), x:50, y:50};
  const c = S.cfg[key];
  if(c.op === undefined) c.op = 100;
  if(c.zoom === undefined) c.zoom = baseZoom();
  if(c.x === undefined) c.x = 50;
  if(c.y === undefined) c.y = 50;
  return c;
}
/* 完整显示时基准倍率 100%（一张照片全放进来）；铺满裁切时 125% 留点可拖余量 */
function baseZoom(){ return S.photoFit === 'contain' ? 100 : 125; }
/* 图片变换：缩放 z；平移范围默认放开，允许把图拖出纸外（纸外部分编辑时能看见，打印才裁掉），
   勾选「图片限制在纸内」时上限收回到刚好不出白边 */
function photoStyleOf(c){
  const z = clamp(c.zoom, 100, 260) / 100;
  const maxPan = (z - 1) * 50;                      // 不出白边的余量（%）
  const room = S.fitInside ? maxPan
             : (S.photoFit === 'contain' ? 58 : maxPan * 2 + 55);
  const tx = (c.x - 50) / 50 * room;
  const ty = (c.y - 50) / 50 * room;
  return {z, maxPan, room, tx, ty};
}
function sideOf(m){
  if(S.sideRule === 'left') return 'left';
  if(S.sideRule === 'right') return 'right';
  return m % 2 === 0 ? 'left' : 'right';   // 偶数月图片在左，奇数月图片在右
}
function zodiacText(){
  if(S.coverZodiac && S.coverZodiac.trim()) return S.coverZodiac.trim();
  if(!window.Solar) return '';
  try{
    const l = Solar.fromYmd(S.year, 7, 1).getLunar();
    return l.getYearInGanZhi() + '年 ' + l.getYearShengXiao() + '年';
  }catch(e){ return ''; }
}

/* =========================================================
   农历 / 节令
   ========================================================= */
const dayCache = new Map();
function dayInfo(y, m, d){
  const k = y + '-' + m + '-' + d;
  if(dayCache.has(k)) return dayCache.get(k);
  const out = {sec:'', fest:'', jq:'', dayCn:'', monthCn:'', lunarDay:0};
  if(window.Solar){
    try{
      const solar = Solar.fromYmd(y, m, d);
      const lunar = solar.getLunar();
      out.lunarDay = lunar.getDay();
      out.dayCn = lunar.getDayInChinese();
      out.monthCn = lunar.getMonthInChinese();
      out.jq = lunar.getJieQi() || '';
      const sf = solar.getFestivals() || [];
      const lf = lunar.getFestivals() || [];
      if(sf.length) out.fest = sf[0];
      else if(lf.length) out.fest = lf[0];
    }catch(e){}
  }
  dayCache.set(k, out);
  return out;
}

/* =========================================================
   整体款式（一套换掉：配色 + 图片编排 + 字体排印）
   ========================================================= */
const SKINS = [
  {v:'classic', n:'经典斜切', bar:'#e8284a',
   pv:'linear-gradient(112deg,#c9b6a0 0 56%,#f3e7d7 56% 100%)',
   patch:{theme:'#e8284a', paper:'#f3e7d7', mode:'slant', gridStyle:'tile', coverStyle:'arc', calOp:94, showEdge:true,
          sideRule:'auto', gridW:100, gridH:100, gridLift:0, notesH:22, photoH:132}},
  {v:'business', n:'商务风', bar:'#123a5c',
   pv:'linear-gradient(105deg,#2b3a48 0 54%,#f7f9fb 54% 100%)',
   patch:{theme:'#123a5c', paper:'#f7f9fb', mode:'slant', gridStyle:'line', coverStyle:'arc', calOp:0, showEdge:false,
          sideRule:'right', gridW:100, gridH:100, gridLift:10, notesH:18, photoH:138}},
  {v:'guochao', n:'国潮风', bar:'#b51f2e',
   pv:'radial-gradient(circle at 68% 34%,#f6ecdd 0 42%,#b51f2e 42% 100%)',
   patch:{theme:'#b51f2e', paper:'#f6ecdd', mode:'band', gridStyle:'tile', coverStyle:'arc', calOp:100, showEdge:false,
          sideRule:'right', gridW:104, gridH:100, gridLift:6, notesH:20, photoH:136}},
  {v:'wenchuang', n:'文创风', bar:'#d9603c',
   pv:'linear-gradient(90deg,#fbf3e4 0 62%,#e7c9a2 62% 100%)',
   patch:{theme:'#d9603c', paper:'#fbf3e4', mode:'band', gridStyle:'line', coverStyle:'arc', calOp:100, showEdge:false,
          sideRule:'left', gridW:100, gridH:100, gridLift:0, notesH:16, photoH:136}},
  {v:'cartoon', n:'卡通风', bar:'#ff6f4d',
   pv:'linear-gradient(120deg,#ffd166 0 38%,#7fd1e0 38% 66%,#fff8ee 66% 100%)',
   patch:{theme:'#ff6f4d', paper:'#fff8ee', mode:'band', gridStyle:'tile', coverStyle:'full', calOp:100, showEdge:false,
          sideRule:'right', gridW:100, gridH:100, gridLift:12, notesH:20, photoH:136}},
  {v:'simple', n:'简约风', bar:'#1c1c1c',
   pv:'repeating-linear-gradient(0deg,#e2e2e2 0 1px,#ffffff 1px 7px)',
   patch:{theme:'#1c1c1c', paper:'#ffffff', mode:'blend', gridStyle:'line', coverStyle:'arc', calOp:0, showEdge:false,
          sideRule:'left', gridW:92, gridH:100, gridLift:0, notesH:14, photoH:134}},
  {v:'vintage', n:'复古风', bar:'#8c4a2f',
   pv:'linear-gradient(90deg,#efe3cc 0 38%,#c2a179 38% 66%,#efe3cc 66% 100%)',
   patch:{theme:'#8c4a2f', paper:'#efe3cc', mode:'band', gridStyle:'tile', coverStyle:'arc', calOp:100, showEdge:false,
          sideRule:'left', gridW:98, gridH:100, gridLift:4, notesH:24, photoH:130}},
  {v:'japan', n:'日系风', bar:'#2f4858',
   pv:'linear-gradient(150deg,#eae6da 0 56%,#ccd8d2 56% 100%)',
   patch:{theme:'#2f4858', paper:'#f7f4ec', mode:'blend', gridStyle:'line', coverStyle:'arc', calOp:90, showEdge:false,
          sideRule:'right', gridW:96, gridH:100, gridLift:0, notesH:18, photoH:128}},
  {v:'fresh', n:'小清新风', bar:'#7fb69b',
   pv:'linear-gradient(130deg,#d9efe2 0 48%,#f7dfe6 48% 100%)',
   patch:{theme:'#7fb69b', paper:'#f4faf5', mode:'blend', gridStyle:'tile', coverStyle:'full', calOp:84, showEdge:false,
          sideRule:'left', gridW:100, gridH:100, gridLift:8, notesH:22, photoH:136}}
];
function skinCls(){ return ' skin-' + (S.skin || 'classic'); }

/* =========================================================
   主题注入
   ========================================================= */
function applyTheme(){
  const root = document.documentElement.style;
  const portrait = S.orient === 'port';
  document.body.classList.toggle('port', portrait);
  document.body.classList.toggle('fitcontain', S.photoFit === 'contain');
  document.body.classList.toggle('fillbg', S.fillBg !== false);
  document.body.classList.toggle('holes-on', !!S.holes);
  document.body.classList.toggle('noguide', S.showGuide === false);
  root.setProperty('--pw', portrait ? '210mm' : '297mm');
  root.setProperty('--ph', portrait ? '297mm' : '210mm');
  const pg = $('#pgStyle');
  if(pg) pg.textContent = '@page{size:' + (portrait ? '210mm 297mm' : '297mm 210mm') + ';margin:0}';
  const vb = $('#verBadge');
  if(vb) vb.textContent = portrait ? 'A4 竖版' : 'A4 横版';
  root.setProperty('--accent', S.theme);
  root.setProperty('--paper', S.paper);
  root.setProperty('--paper-deep', mixHex(S.paper, luminance(S.paper) < .5 ? '#ffffff' : '#000000', .105));
  const dark = luminance(S.paper) < .42;
  root.setProperty('--ink', dark ? '#f7f2ea' : '#42332b');
  root.setProperty('--ink-soft', dark ? 'rgba(247,242,234,.66)' : 'rgba(66,51,43,.62)');
  root.setProperty('--line', dark ? 'rgba(247,242,234,.26)' : 'rgba(66,51,43,.22)');
  root.setProperty('--gw', (S.gridW || 100) + '%');
  root.setProperty('--ghf', ((S.gridH || 100) / 100).toFixed(3));
  root.setProperty('--lift', (S.gridLift || 0) + 'mm');
  root.setProperty('--nh', (S.notesH || 22) + 'mm');
  root.setProperty('--fishh', Math.min(138, Math.max(96, S.photoH || 132)) + 'mm');
  root.setProperty('--calbg', (S.calOp === undefined ? 94 : S.calOp) + '%');
  root.setProperty('--caltile', ((S.calOp === undefined ? 94 : S.calOp) * (dark ? 0.1 : 0.5)).toFixed(0) + '%');
}

/* =========================================================
   页面构建
   ========================================================= */
const stack = $('#stack');
const slot = $('#slot');
const stage = $('#stage');

function photoBlockHTML(key, extraCls){
  const c = cfgOf(key);
  const src = S.photos[key];
  const s = photoStyleOf(c);
  const fit = S.photoFit === 'contain' ? 'contain' : 'cover';
  const style = 'opacity:' + (c.op/100) + ';object-fit:' + fit + ';' +
                'transform:translate(' + s.tx.toFixed(2) + '%,' + s.ty.toFixed(2) + '%) scale(' + s.z + ')';
  return '<div class="photo-wrap ' + (extraCls || '') + '" data-key="' + key + '">' +
      (src ? '<div class="photo-bgc"><img class="photo-bg" src="' + src + '" alt="" aria-hidden="true" draggable="false"></div>' : '') +
      (src ? '<img class="photo" src="' + src + '" alt="" draggable="false" style="' + style + '">' : '') +
      '<div class="ph-empty" ' + (src ? 'hidden' : '') + '><span>点击上传图片</span><small>也可直接拖拽到此处</small></div>' +
    '</div>';
}

/* 顶部线洞：按 孔径/孔距/距顶/左边距 铺一排圆孔，纸宽放不下就自动少一个 */
function holeXs(){
  const W = S.orient === 'port' ? 210 : 297;
  const d = Math.max(3, Math.min(8, S.holeD || 5));
  const gap = Math.max(d + 2, S.holeGap || 28);
  const x0 = Math.max(d / 2 + 3, S.holeX || 40);
  const xs = [];
  for(let x = x0; x + d / 2 <= W - 5 && xs.length < 40; x += gap) xs.push(x);
  return {d, xs};
}
function punchHTML(){
  if(!S.holes) return '';
  const {d, xs} = holeXs();
  if(!xs.length) return '';
  return '<div class="punch" style="top:' + (S.holeY || 10) + 'mm;height:' + d + 'mm">' +
    xs.map(x => '<i style="left:' + (x - d / 2).toFixed(2) + 'mm;width:' + d + 'mm;height:' + d + 'mm"></i>').join('') +
    '</div>';
}
/* 只重画线洞，不重建整页（拖滑块时跟手，也不会让照片重新解码闪一下） */
function refreshPunch(){
  document.querySelectorAll('.page').forEach(p => {
    const old = p.querySelector('.punch');
    if(old) old.remove();
    if(S.holes) p.insertAdjacentHTML('beforeend', punchHTML());
  });
  const hc = document.getElementById('holeCount');
  if(hc) hc.textContent = S.holes ? ('共 ' + holeXs().xs.length + ' 孔') : '已关闭';
}

function buildCover(){
  const el = document.createElement('section');
  el.className = 'page cover cov-' + S.coverStyle + skinCls() + ' on' + (S.photos.cover ? '' : ' no-photo');
  el.dataset.key = 'cover';
  const yearTxt = (S.coverYear && S.coverYear.trim()) || String(S.year);
  el.innerHTML =
    photoBlockHTML('cover') +
    (S.coverStyle === 'arc'
      ? '<div class="clipbox"><div class="arc"></div><div class="arc-line"></div></div>'
      : '<div class="scrim"></div>') +
    '<div class="covtext">' +
      '<div class="cyear">' + yearTxt + '</div>' +
      '<div class="czodiac">' + (zodiacText() || '') + '</div>' +
      '<div class="cgreet">' + (S.coverGreet || '') + '</div>' +
    '</div>' +
    '<div class="cov-badge">' + yearTxt + ' · DESK CALENDAR</div>';
  el.insertAdjacentHTML('beforeend', punchHTML());
  return el;
}

function buildMonth(m){
  const y = S.year;
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const startIdx = (first.getDay() - S.weekStart + 7) % 7;
  // 5~6 行：够用即止，避免整行灰色空格；网格高度固定，所以 12 页的排版始终对齐
  const rows = Math.max(5, Math.min(6, Math.ceil((startIdx + daysInMonth) / 7)));
  const total = rows * 7;
  const side = sideOf(m);

  const el = document.createElement('section');
  el.className = 'page m-page mode-' + S.mode + ' side-' + side + skinCls() + ' grid-' + S.gridStyle +
                 (S.showEdge ? ' show-edge' : '') +
                 (S.photos[m] ? '' : ' no-photo');
  el.dataset.m = m;

  // 月格最大宽度：不让它越出纸面（宁可少压一点图，也不能被裁掉两列）
  const portrait = S.orient === 'port';
  const EDGE = {slant:9, blend:9, band:13, watermark:14}[S.mode] || 9;
  const PHOTO_EDGE = {slant:155, blend:150, band:126, watermark:14}[S.mode] || 150;
  let bodyL, bodyR;
  if(S.mode === 'watermark'){ bodyL = 14; bodyR = 14; }
  else if(side === 'left'){ bodyL = PHOTO_EDGE; bodyR = EDGE; }
  else { bodyL = EDGE; bodyR = PHOTO_EDGE; }
  const growSide = side === 'left' ? bodyR : bodyL;
  el.style.setProperty('--gwmax', (portrait ? 184 : Math.max(60, 294 - growSide)) + 'mm');

  const wdNames = S.weekStart === 1 ? WD_MON : WD_SUN;
  let wdHTML = '';
  for(let i = 0; i < 7; i++){
    const we = (S.weekStart === 1) ? (i >= 5) : (i === 0 || i === 6);
    wdHTML += '<div class="wd' + (we ? ' we' : '') + '">' + wdNames[i] + '</div>';
  }

  let cells = '';
  const today = new Date();
  for(let i = 0; i < total; i++){
    const dOff = i - startIdx;
    const dt = new Date(y, m - 1, 1 + dOff);
    const dnum = dt.getDate();
    const out = dt.getMonth() !== (m - 1);
    const we = dt.getDay() === 0 || dt.getDay() === 6;
    const info = dayInfo(dt.getFullYear(), dt.getMonth() + 1, dnum);

    let sec = '';
    if(S.showFestival && info.fest && info.fest.length <= 5) sec = info.fest;
    else if(S.showJieqi && info.jq) sec = info.jq;
    else if(S.showLunar){
      sec = info.lunarDay === 1 ? (info.monthCn + '月') : (info.dayCn || '');
    }
    const secStyle = sec.length >= 5 ? ' style="font-size:2.45mm;letter-spacing:0"' : '';

    const cls = ['cell'];
    if(out) cls.push('out');
    if(we) cls.push('we');
    if(info.fest && S.showFestival && info.fest.length <= 5) cls.push('hol');
    if(info.jq && !(info.fest && info.fest.length <= 5) && S.showJieqi) cls.push('jq');
    if(dt.getFullYear() === today.getFullYear() && dt.getMonth() === today.getMonth() && dnum === today.getDate() && !out) cls.push('today');
    const nk = dt.getFullYear() + '-' + (dt.getMonth() + 1) + '-' + dnum;
    if(S.showNotes && S.notes[nk]) cls.push('has-note');

    cells += '<div class="' + cls.join(' ') + '" data-date="' + nk + '">' +
        '<span class="d">' + dnum + '</span>' +
        (sec ? '<span class="l"' + secStyle + '>' + sec + '</span>' : '') +
      '</div>';
  }

  const notesPanel = S.showNotes ? notesPanelHTML(y, m) : '';
  const cnSize = MONTH_CN[m - 1].length >= 3 ? '20mm' : '26mm';

  el.innerHTML =
    photoBlockHTML(m) +
    (S.mode === 'blend' ? '<div class="veil"></div>' : '') +
    (S.mode === 'watermark' ? '<div class="wash"></div><div class="frame"></div>' : '') +
    (S.mode === 'slant' ? '<div class="edge"></div>' : '') +
    '<div class="body">' +
      '<div class="head">' +
        '<div class="yr">' + y + '</div>' +
        '<div class="cn" style="font-size:' + cnSize + '">' + MONTH_CN[m - 1] + '月</div>' +
        '<div class="en">' + MONTH_EN[m - 1] + '</div>' +
        decoHTML(m) +
      '</div>' +
      '<div class="cal" style="grid-template-rows:8.6mm repeat(' + rows + ',1fr)">' + wdHTML + cells + '</div>' +
      notesPanel +
      (S.showNotes ? '' :
      '<div class="foot">' +
        '<div class="fl">' + (S.footerText || '') + '</div>' +
      '</div>') +
    '</div>';

  // 标题对齐：图片在左 → 标题靠右（贴住外侧），反之靠左；竖版一律靠左
  const head = el.querySelector('.head');
  head.className = 'head ' + (portrait ? 'al-l' : (side === 'left' ? 'al-r' : 'al-l'));
  el.insertAdjacentHTML('beforeend', punchHTML());
  return el;
}

/* 每款样式在标题区追加的小元素（内容各不相同） */
function decoHTML(m){
  const y = S.year;
  switch(S.skin){
    case 'business':
      return '<div class="dc-no">NO.' + String(m).padStart(2, '0') + ' · ' + y + '</div>';
    case 'guochao': {
      let gz = '';
      try{ if(window.Solar) gz = Solar.fromYmd(y, 7, 1).getLunar().getYearInGanZhi(); }catch(e){}
      return '<div class="dc-seal">' + (gz || '') + '</div>';
    }
    case 'wenchuang':
      return '<div class="dc-tag">MONTH ' + String(m).padStart(2, '0') + '</div>';
    case 'cartoon':
      return '<div class="dc-dots"><i></i><i></i><i></i><i></i></div>';
    case 'vintage':
      return '<div class="dc-orn">✦ ✦ ✦</div>';
    case 'japan':
      return '<div class="dc-v">' + y + ' · ' + MONTH_CN[m - 1] + '月</div>';
    case 'fresh':
      return '<div class="dc-soft"></div>';
    default:
      return '';
  }
}

/* 备注栏（页脚位置）：本月已有的日期备注 + 下面横线书写区 */
function monthNoteItems(y, m){
  const prefix = y + '-' + m + '-';
  return Object.keys(S.notes).filter(k => k.indexOf(prefix) === 0).sort((a,b) => {
    return parseInt(a.split('-')[2],10) - parseInt(b.split('-')[2],10);
  });
}
function notesPanelHTML(y, m){
  const items = monthNoteItems(y, m);
  const show = items.slice(0, 8).map(k => {
    const d = parseInt(k.split('-')[2], 10);
    return '<b>' + d + '日</b> ' + escapeHTML(S.notes[k]).slice(0, 16);
  }).join('　·　') + (items.length > 8 ? '　·　…共 ' + items.length + ' 条' : '');
  return '<div class="mnotes" style="--ndx:' + (S.notesDx || 0) + 'mm;--ndy:' + (S.notesDy || 0) + 'mm">' +
      '<div class="np-top">' +
        '<div class="np-t">Notes 备注</div>' +
        (show ? '<div class="np-items">' + show + '</div>' : '') +
      '</div>' +
      '<div class="np-lines"></div>' +
    '</div>';
}

function escapeHTML(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function buildAll(){
  stack.innerHTML = '';
  stack.appendChild(buildCover());
  for(let m = 1; m <= 12; m++) stack.appendChild(buildMonth(m));
  applyNotesOffset();
  syncAspect();
  setPage(S.page, true);
}

/* 把每张照片的原始宽高比记到图框上（--ar），完整显示时相框才能贴着照片长 */
function syncAspect(){
  stack.querySelectorAll('.photo-wrap').forEach(w => {
    const img = w.querySelector('img.photo');
    if(!img) return;
    const set = () => {
      if(img.naturalWidth && img.naturalHeight){
        w.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4));
      }
    };
    if(img.complete && img.naturalWidth) set();
    else img.addEventListener('load', set, {once:true});
  });
}

/* =========================================================
   视图缩放 / 翻页
   ========================================================= */
const PX_PER_MM = 3.7795275591;
function pageMM(){ return S.orient === 'port' ? {w:210, h:297} : {w:297, h:210}; }
function pagePx(){ const m = pageMM(); return {w:m.w * PX_PER_MM, h:m.h * PX_PER_MM}; }

function fit(){
  const mob = window.matchMedia('(max-width:820px)').matches;
  const padX = mob ? 16 : 60, padY = mob ? 18 : 74;
  const w = Math.max(160, stage.clientWidth - padX);
  const h = Math.max(160, stage.clientHeight - padY);
  const px = pagePx();
  const s = Math.min(w / px.w, h / px.h);
  stack.style.transform = 'scale(' + s + ')';
  slot.style.width = (px.w * s) + 'px';
  slot.style.height = (px.h * s) + 'px';
}

function setPage(i, silent){
  S.page = clamp(i, 0, 12);
  const pages = stack.querySelectorAll('.page');
  pages.forEach((p, idx) => p.classList.toggle('on', idx === S.page));
  syncTabs();
  syncUI();
  if(typeof syncMobilePageBar === 'function') syncMobilePageBar();
  if(!silent) saveState();
}

function syncTabs(){
  document.querySelectorAll('#tabs button').forEach((b, i) => b.classList.toggle('on', i === S.page));
  const tab = document.querySelectorAll('#tabs button')[S.page];
  if(tab && tab.scrollIntoView) tab.scrollIntoView({block:'nearest', inline:'center'});
}

/* =========================================================
   UI 同步
   ========================================================= */
const THEME_COLORS = ['#e8284a','#c8382b','#d98016','#2f8f62','#2b6cb0','#5b4bb0','#a3457e','#2f3542'];
const PAPER_COLORS = ['#f3e7d7','#faf6ee','#efe6e6','#e8eef0','#eef0e6','#e6e9ef','#f6efe6','#dcd6cc'];

function buildStaticUI(){
  // 整体款式
  const sl = $('#skinList');
  sl.innerHTML = SKINS.map(k =>
    '<div class="skin" data-skin="' + k.v + '"><div class="pv" style="background:' + k.pv +
    '"><i style="background:' + k.bar + '"></i></div><div class="nm">' + k.n + '</div></div>'
  ).join('');
  const scEl = $('#skinCount'); if(scEl) scEl.textContent = SKINS.length + ' 款';
  sl.querySelectorAll('.skin').forEach(el => {
    el.addEventListener('click', () => {
      const k = SKINS.find(s => s.v === el.dataset.skin);
      if(!k) return;
      S.skin = k.v;
      Object.assign(S, k.patch);
      render();
      toast('已换成「' + k.n + '」');
    });
  });

  // 月份下拉
  const ms = $('#monthSelect');
  ms.innerHTML = '<option value="0">封面</option>' +
    MONTH_CN.map((n, i) => '<option value="' + (i+1) + '">' + n + '月</option>').join('');

  // 顶部页码
  const tabs = $('#tabs');
  tabs.innerHTML = '<button>封面</button>' + MONTH_CN.map((n, i) => '<button>' + n + '月</button>').join('');
  tabs.querySelectorAll('button').forEach((b, i) => {
    b.addEventListener('click', () => setPage(i));
  });

  // 版式卡片
  const modes = [
    {v:'slant', n:'斜切对角', bg:'linear-gradient(112deg,#c9b6a0 0 58%,#efe3d2 58% 100%)'},
    {v:'blend', n:'柔化融合', bg:'linear-gradient(105deg,#c9b6a0 0%,#efe3d2 72%)'},
    {v:'band',  n:'竖幅留白', bg:'linear-gradient(90deg,#efe3d2 0 32%,#c9b6a0 32% 62%,#efe3d2 62% 100%)'},
    {v:'watermark', n:'满版水印', bg:'linear-gradient(0deg,rgba(239,227,210,.72),rgba(239,227,210,.72)),linear-gradient(90deg,#c9b6a0,#c9b6a0)'}
  ];
  $('#modeList').innerHTML = modes.map(m =>
    '<div class="mode" data-mode="' + m.v + '"><div class="mini" style="background:' + m.bg + '"></div>' + m.n + '</div>'
  ).join('');
  $('#modeList').querySelectorAll('.mode').forEach(el => {
    el.addEventListener('click', () => {
      const prev = S.mode;
      S.mode = el.dataset.mode;
      // 首次切到满版水印时，把仍是 100% 的图片压到 45%，水印感才成立
      if(S.mode === 'watermark' && prev !== 'watermark'){
        let allFull = true;
        for(let i = 1; i <= 12; i++){ if(cfgOf(i).op !== 100) allFull = false; }
        if(allFull) for(let i = 1; i <= 12; i++) cfgOf(i).op = 45;
      }
      render();
    });
  });

  // 主题色
  const ts = $('#themeSw');
  ts.innerHTML = THEME_COLORS.map(c =>
    '<div class="sw" data-c="' + c + '" style="background:' + c + '"></div>'
  ).join('') + '<div class="sw pick"><input type="color" id="themePick" value="' + S.theme + '"></div>';
  ts.querySelectorAll('.sw[data-c]').forEach(el => {
    el.addEventListener('click', () => { S.theme = el.dataset.c; $('#themePick').value = S.theme; render(); });
  });
  $('#themePick').addEventListener('input', e => { S.theme = e.target.value; applyTheme(); render(false); });

  // 纸张色
  const ps = $('#paperSw');
  ps.innerHTML = PAPER_COLORS.map(c =>
    '<div class="sw" data-c="' + c + '" style="background:' + c + '"></div>'
  ).join('') + '<div class="sw pick"><input type="color" id="paperPick" value="' + S.paper + '"></div>';
  ps.querySelectorAll('.sw[data-c]').forEach(el => {
    el.addEventListener('click', () => { S.paper = el.dataset.c; $('#paperPick').value = S.paper; render(); });
  });
  $('#paperPick').addEventListener('input', e => { S.paper = e.target.value; applyTheme(); render(false); });
}

function syncUI(){
  $('#yearInput').value = S.year;
  $('#monthSelect').value = String(S.page);
  $('#coverYear').value = S.coverYear || '';
  $('#coverZodiac').value = S.coverZodiac || '';
  $('#coverZodiac').placeholder = '自动：' + (zodiacText() || '');
  $('#coverGreet').value = S.coverGreet || '';
  $('#footerText').value = S.footerText || '';
  $('#showLunar').checked = S.showLunar;
  $('#showFestival').checked = S.showFestival;
  $('#showJieqi').checked = S.showJieqi;
  $('#showNotes').checked = S.showNotes;
  $('#showEdge').checked = S.showEdge;
  $('#weekStartMon').checked = S.weekStart === 1;
  $('#fitWhole').checked = S.photoFit === 'contain';
  $('#fitInside').checked = !!S.fitInside;
  $('#gridLine').checked = S.gridStyle === 'line';
  $('#showGuide').checked = S.showGuide !== false;
  $('#photoH').value = S.photoH || 132; $('#photoHVal').textContent = (S.photoH || 132) + 'mm';
  $('#fillBg').checked = S.fillBg !== false;
  $('#holes').checked = !!S.holes;
  $('#holeD').value = S.holeD || 5; $('#holeDVal').textContent = (S.holeD || 5) + 'mm';
  $('#holeGap').value = S.holeGap || 28; $('#holeGapVal').textContent = (S.holeGap || 28) + 'mm';
  $('#holeY').value = S.holeY || 10; $('#holeYVal').textContent = (S.holeY || 10) + 'mm';
  $('#holeX').value = S.holeX || 40; $('#holeXVal').textContent = (S.holeX || 40) + 'mm';
  $('#holeCount').textContent = S.holes ? ('共 ' + holeXs().xs.length + ' 孔') : '已关闭';

  document.querySelectorAll('#coverStyleSeg button').forEach(b => b.classList.toggle('on', b.dataset.cov === S.coverStyle));
  document.querySelectorAll('#skinList .skin').forEach(b => b.classList.toggle('on', b.dataset.skin === (S.skin || 'classic')));
  document.querySelectorAll('#sideSeg button').forEach(b => b.classList.toggle('on', b.dataset.side === S.sideRule));
  document.querySelectorAll('#orientSeg button').forEach(b => b.classList.toggle('on', b.dataset.o === S.orient));
  document.querySelectorAll('#modeList .mode').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
  document.querySelectorAll('#themeSw .sw[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === S.theme.toLowerCase()));
  document.querySelectorAll('#paperSw .sw[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === S.paper.toLowerCase()));

  // 图片区联动
  const isCover = S.page === 0;
  const key = isCover ? 'cover' : S.page;
  const c = cfgOf(key);
  $('#photoHint').textContent = isCover ? '封面' : (MONTH_CN[S.page - 1] + '月');
  $('#monthUpload').classList.toggle('has', !!S.photos[key]);
  $('#monthUpload .u-t').textContent = S.photos[key] ? '点击更换本月图片' : '点击 / 拖拽上传';
  $('#mOp').value = c.op; $('#mOpVal').textContent = c.op + '%';
  if($('#mZoom')){ $('#mZoom').value = c.zoom; $('#mZoomVal').textContent = c.zoom + '%'; }
  const cc = cfgOf('cover');
  $('#coverOp').value = cc.op; $('#coverOpVal').textContent = cc.op + '%';
  if($('#coverZoom')){ $('#coverZoom').value = cc.zoom; $('#coverZoomVal').textContent = cc.zoom + '%'; }
  $('#gridW').value = S.gridW; $('#gridWVal').textContent = S.gridW + '%';
  $('#gridH').value = S.gridH; $('#gridHVal').textContent = S.gridH + '%';
  $('#gridLift').value = S.gridLift; $('#gridLiftVal').textContent = S.gridLift + 'mm';
  $('#calOp').value = S.calOp; $('#calOpVal').textContent = S.calOp + '%';
  $('#notesH').value = S.notesH; $('#notesHVal').textContent = S.notesH + 'mm';
  $('#coverUpload').classList.toggle('has', !!S.photos['cover']);
  $('#coverUpload span').textContent = S.photos['cover'] ? '点击更换封面照片' : '点击上传封面照片';
  $('#coverHint').textContent = isCover ? '正在预览' : '第 1 页';

  // 备注
  const sel = document.querySelector('.page.on .cell.sel');
  $('#noteHint').textContent = curDate ? curDate.replace(/-/g, '/') : '未选择日期';
  $('#noteText').value = curDate ? (S.notes[curDate] || '') : '';
  renderNoteList();
}

function renderNoteList(){
  const y = S.year, m = S.page || 1;
  const prefix = y + '-' + m + '-';
  const items = Object.keys(S.notes).filter(k => k.indexOf(prefix) === 0)
    .sort((a,b) => parseInt(a.split('-')[2],10) - parseInt(b.split('-')[2],10));
  $('#noteList').innerHTML = items.map(k =>
    '<div class="ni" data-k="' + k + '"><b>' + k.split('-')[2] + '日</b><span>' + escapeHTML(S.notes[k]) + '</span><i data-del="' + k + '">✕</i></div>'
  ).join('') || '<div class="tip" style="margin-top:2px">本月暂无备注</div>';
  $('#noteList').querySelectorAll('[data-del]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      delete S.notes[el.dataset.del];
      if(curDate === el.dataset.del) curDate = null;
      render();
    });
  });
  $('#noteList').querySelectorAll('.ni').forEach(el => {
    el.addEventListener('click', () => { curDate = el.dataset.k; syncUI(); markSelected(); });
  });
}

function markSelected(){
  stack.querySelectorAll('.cell.sel').forEach(c => c.classList.remove('sel'));
  if(!curDate) return;
  stack.querySelectorAll('.cell[data-date="' + curDate + '"]').forEach(c => {
    if(!c.classList.contains('out')) c.classList.add('sel');
  });
}

/* =========================================================
   主渲染
   ========================================================= */
function render(rebuild){
  applyTheme();
  if(rebuild === false){
    // 仅刷新图片样式（拖滑块时用，避免重建 DOM 卡顿）
    stack.querySelectorAll('.photo-wrap').forEach(w => applyPhotoStyle(w.dataset.key, w));
    syncUI();
    saveState();
    return;
  }
  buildAll();
  fit();
  markSelected();
  syncUI();
  saveState();
}

function applyPhotoStyle(key, wrap){
  const w = wrap || stack.querySelector('.photo-wrap[data-key="' + key + '"]');
  if(!w) return;
  const c = cfgOf(key);
  const s = photoStyleOf(c);
  const img = w.querySelector('img.photo');
  if(img){
    img.style.objectFit = S.photoFit === 'contain' ? 'contain' : 'cover';
    img.style.opacity = c.op / 100;
    img.style.transform = 'translate(' + s.tx.toFixed(2) + '%,' + s.ty.toFixed(2) + '%) scale(' + s.z + ')';
  }
}

/* 备注栏位置：所有页共享一个偏移量（mm） */
function applyNotesOffset(){
  stack.querySelectorAll('.mnotes').forEach(el => {
    el.style.setProperty('--ndx', (S.notesDx || 0) + 'mm');
    el.style.setProperty('--ndy', (S.notesDy || 0) + 'mm');
  });
}

/* =========================================================
   图片上传
   ========================================================= */
let pendingKey = null;
const filePicker = $('#filePicker');

function openPick(key){ pendingKey = key; filePicker.value = ''; filePicker.click(); }

function fileToDataURL(file, maxSide){
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth, h = img.naturalHeight;
        const scale = Math.min(1, (maxSide || 1800) / Math.max(w, h));
        const cv = document.createElement('canvas');
        cv.width = Math.round(w * scale);
        cv.height = Math.round(h * scale);
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        try{ resolve(cv.toDataURL('image/jpeg', 0.86)); }
        catch(e){ resolve(fr.result); }
      };
      img.onerror = reject;
      img.src = fr.result;
    };
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

async function takeFile(file, key){
  if(!file || !/^image\//.test(file.type)){ toast('请选择图片文件'); return; }
  try{
    const data = await fileToDataURL(file, 1800);
    S.photos[key] = data;
    const c = cfgOf(key);
    c.zoom = baseZoom(); c.x = 50; c.y = 50;
    if(S.mode === 'watermark' && c.op === 100) c.op = 45;
    render();
    toast('图片已更新');
  }catch(e){ toast('图片读取失败，请换一张试试'); }
}

filePicker.addEventListener('change', e => {
  if(e.target.files && e.target.files[0]) takeFile(e.target.files[0], pendingKey);
});

/* =========================================================
   舞台上：点击上传 / 拖拽取景 / 滚轮缩放
   ========================================================= */
let drag = null;       // 图片取景拖动
let ndrag = null;      // 备注栏拖动

stack.addEventListener('pointerdown', e => {
  // 1) 备注栏：直接拖
  const nb = e.target.closest('.mnotes');
  if(nb){
    const pg = nb.closest('.page.on');
    if(pg){
      ndrag = {page:pg, sx:e.clientX, sy:e.clientY, dx:S.notesDx || 0, dy:S.notesDy || 0};
      try{ nb.setPointerCapture(e.pointerId); }catch(_){}
      return;
    }
  }
  // 2) 图片取景
  const wrap = e.target.closest('.photo-wrap');
  if(!wrap) return;
  const key = wrap.dataset.key;
  if(!S.photos[key]) return;
  if(key !== 'cover' && Number(key) !== S.page) return;
  const c0 = cfgOf(key);
  drag = {
    key, wrap,
    sx: e.clientX, sy: e.clientY,
    x: c0.x, y: c0.y,
    rect: wrap.getBoundingClientRect(),
    moved: false
  };
  try{ wrap.setPointerCapture(e.pointerId); }catch(_){}
});

stack.addEventListener('pointermove', e => {
  if(ndrag){
    const pr = ndrag.page.getBoundingClientRect();
    const W = pageMM().w;
    const f = W / Math.max(1, pr.width);            // px → mm
    S.notesDx = Math.round(clamp(ndrag.dx + (e.clientX - ndrag.sx) * f, -Math.round(W*0.45), Math.round(W*0.7)));
    S.notesDy = Math.round(clamp(ndrag.dy + (e.clientY - ndrag.sy) * f, -190, 150));
    applyNotesOffset();
    return;
  }
  if(!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if(Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
  const c = cfgOf(drag.key);
  const s = photoStyleOf(c);
  const k = 50 / Math.max(1, s.room);      // 位置值 → 位移百分比（1:1 跟手）
  c.x = clamp(drag.x + dx / Math.max(1, drag.rect.width) * 100 * k, 0, 100);
  c.y = clamp(drag.y + dy / Math.max(1, drag.rect.height) * 100 * k, 0, 100);
  applyPhotoStyle(drag.key, drag.wrap);
});

stack.addEventListener('pointerup', e => {
  if(ndrag){ ndrag = null; saveState(); return; }
  if(!drag) return;
  const d = drag; drag = null;
  if(!d.moved){
    if(S.photos[d.key]) toast('拖动取景 · 滚轮缩放 · 双击复位；换图点左栏「当前页图片」');
    else openPick(d.key);
  }
  syncUI();
  saveState();
});

// 双击：图片复位 / 备注栏复位
stack.addEventListener('dblclick', e => {
  const nb = e.target.closest('.mnotes');
  if(nb){
    S.notesDx = 0; S.notesDy = 0; applyNotesOffset(); saveState();
    toast('备注栏已回到原位');
    return;
  }
  const wrap = e.target.closest('.photo-wrap');
  if(!wrap || !S.photos[wrap.dataset.key]) return;
  const c = cfgOf(wrap.dataset.key);
  c.x = 50; c.y = 50; c.zoom = baseZoom();
  applyPhotoStyle(wrap.dataset.key, wrap);
  syncUI(); saveState();
});

stack.addEventListener('wheel', e => {
  const wrap = e.target.closest('.photo-wrap');
  if(!wrap) return;
  const key = wrap.dataset.key;
  if(!S.photos[key]) return;
  if(key !== 'cover' && Number(key) !== S.page) return;
  e.preventDefault();
  const c = cfgOf(key);
  c.zoom = clamp(c.zoom - e.deltaY * 0.12, 100, 260);
  applyPhotoStyle(key, wrap);
  syncUI();
  saveState();
}, {passive:false});

// 拖文件到页面
stack.addEventListener('dragover', e => {
  const wrap = e.target.closest('.photo-wrap');
  if(!wrap) return;
  e.preventDefault();
  wrap.style.outline = '1mm solid var(--accent)';
  wrap.style.outlineOffset = '-1mm';
});
stack.addEventListener('dragleave', e => {
  const wrap = e.target.closest('.photo-wrap');
  if(wrap){ wrap.style.outline = ''; }
});
stack.addEventListener('drop', e => {
  const wrap = e.target.closest('.photo-wrap');
  if(!wrap) return;
  e.preventDefault();
  wrap.style.outline = '';
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if(f) takeFile(f, wrap.dataset.key);
});

// 点击日历格选日期 / 点击空白图位上传
stack.addEventListener('click', e => {
  const ph = e.target.closest('.ph-empty');
  if(ph){
    const w = ph.closest('.photo-wrap');
    if(w) openPick(w.dataset.key);
    return;
  }
  // 空的图位（还没上传照片）：点哪儿都能上传
  const ew = e.target.closest('.photo-wrap');
  if(ew && !ew.querySelector('img.photo')){
    openPick(ew.dataset.key);
    return;
  }
  const cell = e.target.closest('.cell');
  if(!cell) return;
  if(!cell.dataset.date) return;
  curDate = cell.dataset.date;
  markSelected();
  syncUI();
});

/* =========================================================
   侧栏事件
   ========================================================= */
let curDate = null;
const debounceRender = (() => {
  let t = null;
  return (fn) => { clearTimeout(t); t = setTimeout(fn, 120); };
})();

function bindSidebar(){
  $('#yPrev').addEventListener('click', () => { S.year = clamp(S.year - 1, 1901, 2099); render(); });
  $('#yNext').addEventListener('click', () => { S.year = clamp(S.year + 1, 1901, 2099); render(); });
  $('#yearInput').addEventListener('change', e => {
    S.year = clamp(parseInt(e.target.value || '2027', 10), 1901, 2099);
    render();
  });
  $('#monthSelect').addEventListener('change', e => setPage(parseInt(e.target.value, 10)));
  $('#prevPage').addEventListener('click', () => setPage(S.page - 1));
  $('#nextPage').addEventListener('click', () => setPage(S.page + 1));

  // 封面
  document.querySelectorAll('#coverStyleSeg button').forEach(b => {
    b.addEventListener('click', () => { S.coverStyle = b.dataset.cov; render(); });
  });
  $('#coverYear').addEventListener('input', e => { S.coverYear = e.target.value; debounceRender(() => render()); });
  $('#coverZodiac').addEventListener('input', e => { S.coverZodiac = e.target.value; debounceRender(() => render()); });
  $('#coverGreet').addEventListener('input', e => { S.coverGreet = e.target.value; debounceRender(() => render()); });
  $('#coverUpload').addEventListener('click', () => openPick('cover'));
  $('#coverOp').addEventListener('input', e => {
    cfgOf('cover').op = parseInt(e.target.value, 10);
    $('#coverOpVal').textContent = e.target.value + '%';
    applyPhotoStyle('cover');
    saveState();
  });
  $('#coverReset').addEventListener('click', () => {
    const c = cfgOf('cover');
    c.x = 50; c.y = 50; c.zoom = baseZoom();
    applyPhotoStyle('cover'); syncUI(); saveState();
  });

  // 版式与方位
  document.querySelectorAll('#sideSeg button').forEach(b => {
    b.addEventListener('click', () => { S.sideRule = b.dataset.side; render(); });
  });
  $('#showEdge').addEventListener('change', e => { S.showEdge = e.target.checked; render(); });
  $('#weekStartMon').addEventListener('change', e => { S.weekStart = e.target.checked ? 1 : 0; render(); });
  $('#fitWhole').addEventListener('change', e => {
    S.photoFit = e.target.checked ? 'contain' : 'cover';
    // 换模式时把取景归位，避免上一套的放大值把照片裁掉
    const keys = ['cover', ...Array.from({length:12}, (_,i) => i+1)];
    keys.forEach(k => { const c = cfgOf(k); c.zoom = baseZoom(); c.x = 50; c.y = 50; });
    render();
    toast(S.photoFit === 'contain' ? '照片已改成完整显示' : '照片已改成铺满裁切');
  });
  $('#fitInside').addEventListener('change', e => { S.fitInside = e.target.checked; render(false); });

  // 横版 / 竖版
  document.querySelectorAll('#orientSeg button').forEach(b => {
    b.addEventListener('click', () => {
      if(S.orient === b.dataset.o) return;
      S.orient = b.dataset.o;
      render();
      toast(S.orient === 'port' ? '已切换为 A4 竖版 210×297' : '已切换为 A4 横版 297×210');
    });
  });

  // 当前页图片
  $('#monthUpload').addEventListener('click', () => openPick(S.page === 0 ? 'cover' : S.page));
  $('#mOp').addEventListener('input', e => {
    const key = S.page === 0 ? 'cover' : S.page;
    cfgOf(key).op = parseInt(e.target.value, 10);
    $('#mOpVal').textContent = e.target.value + '%';
    applyPhotoStyle(key);
    saveState();
  });
  $('#resetPos').addEventListener('click', () => {
    const key = S.page === 0 ? 'cover' : S.page;
    const c = cfgOf(key);
    c.x = 50; c.y = 50; c.zoom = baseZoom();
    applyPhotoStyle(key); syncUI(); saveState();
  });
  $('#applyAllOp').addEventListener('click', () => {
    const key = S.page === 0 ? 'cover' : S.page;
    const op = cfgOf(key).op;
    for(let i = 1; i <= 12; i++) cfgOf(i).op = op;
    applyTheme(); stack.querySelectorAll('.photo-wrap').forEach(w => applyPhotoStyle(w.dataset.key, w));
    saveState(); toast('已把 ' + op + '% 应用到 12 个月');
  });

  // 日历内容
  $('#showLunar').addEventListener('change', e => { S.showLunar = e.target.checked; render(); });
  $('#showFestival').addEventListener('change', e => { S.showFestival = e.target.checked; render(); });
  $('#showJieqi').addEventListener('change', e => { S.showJieqi = e.target.checked; render(); });
  $('#showNotes').addEventListener('change', e => { S.showNotes = e.target.checked; render(); });
  $('#gridLine').addEventListener('change', e => { S.gridStyle = e.target.checked ? 'line' : 'tile'; render(); });
  $('#showGuide').addEventListener('change', e => { S.showGuide = e.target.checked; applyTheme(); });
  $('#photoH').addEventListener('input', e => {
    S.photoH = parseInt(e.target.value, 10);
    $('#photoHVal').textContent = S.photoH + 'mm';
    applyTheme(); saveState();
  });
  $('#fillBg').addEventListener('change', e => { S.fillBg = e.target.checked; applyTheme(); saveState(); });

  // 线洞
  $('#holes').addEventListener('change', e => { S.holes = e.target.checked; applyTheme(); refreshPunch(); saveState(); });
  const holeBind = [['#holeD', 'holeD', 'mm'], ['#holeGap', 'holeGap', 'mm'], ['#holeY', 'holeY', 'mm'], ['#holeX', 'holeX', 'mm']];
  holeBind.forEach(([sel, key, unit]) => {
    $(sel).addEventListener('input', e => {
      S[key] = parseFloat(e.target.value);
      $(sel + 'Val').textContent = S[key] + unit;
      refreshPunch();
      saveState();
    });
  });
  $('#footerText').addEventListener('input', e => { S.footerText = e.target.value; debounceRender(() => render()); });

  // 月格尺寸 / 备注栏
  $('#gridW').addEventListener('input', e => {
    S.gridW = parseInt(e.target.value, 10);
    $('#gridWVal').textContent = S.gridW + '%';
    applyTheme(); saveState();
  });
  $('#gridH').addEventListener('input', e => {
    S.gridH = parseInt(e.target.value, 10);
    $('#gridHVal').textContent = S.gridH + '%';
    applyTheme(); saveState();
  });
  $('#gridLift').addEventListener('input', e => {
    S.gridLift = parseInt(e.target.value, 10);
    $('#gridLiftVal').textContent = S.gridLift + 'mm';
    applyTheme(); saveState();
  });
  $('#calOp').addEventListener('input', e => {
    S.calOp = parseInt(e.target.value, 10);
    $('#calOpVal').textContent = S.calOp + '%';
    applyTheme(); saveState();
  });
  $('#notesH').addEventListener('input', e => {
    S.notesH = parseInt(e.target.value, 10);
    $('#notesHVal').textContent = S.notesH + 'mm';
    applyTheme(); saveState();
  });
  $('#notesReset').addEventListener('click', () => {
    S.notesDx = 0; S.notesDy = 0;
    applyNotesOffset(); saveState();
    toast('备注栏已回到原位');
  });

  // 备注
  $('#saveNote').addEventListener('click', () => {
    if(!curDate){ toast('请先在日历里点一个日期'); return; }
    const v = $('#noteText').value.trim();
    if(!v){ delete S.notes[curDate]; }
    else{ S.notes[curDate] = v; }
    render();
    toast(v ? '备注已保存' : '备注已清空');
  });
  $('#delNote').addEventListener('click', () => {
    if(!curDate) return;
    delete S.notes[curDate];
    $('#noteText').value = '';
    render();
  });

  // 打印
  const doPrintAll = () => { document.body.classList.remove('print-single'); setTimeout(() => window.print(), 60); };
  const doPrintOne = () => { document.body.classList.add('print-single'); setTimeout(() => window.print(), 60); };
  $('#printAll').addEventListener('click', doPrintAll);
  $('#printOne').addEventListener('click', doPrintOne);
  $('#pdfBtn').addEventListener('click', () => {
    toast('打印窗口里把「目标」选为「另存为 PDF」即可');
    document.body.classList.remove('print-single');
    setTimeout(() => window.print(), 400);
  });
  $('#resetBtn').addEventListener('click', () => {
    if(!confirm('确定清空所有图片与设置，恢复初始状态？')) return;
    S = structuredClone(DEFAULTS);
    S.year = new Date().getFullYear() + 1;
    localStorage.removeItem(KEY_STORE);
    buildAll(); fit(); syncUI();
  });

  window.addEventListener('afterprint', () => document.body.classList.remove('print-single'));
  document.addEventListener('keydown', e => {
    if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if(e.key === 'ArrowLeft') setPage(S.page - 1);
    if(e.key === 'ArrowRight') setPage(S.page + 1);
  });

  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fit, 120); });
}

/* =========================================================
   移动端交互：底部抽屉 / 导航分组 / 缩放滑块 / 双指缩放 / 长按复位
   ========================================================= */
function isMobile(){ return window.matchMedia('(max-width:820px)').matches; }

// 每个底部 Tab 对应显示的 sec 判定：返回 true 表示该 sec 归此 tab
function secBelongsTo(sec, tab){
  const g = sec.dataset.sec;
  if(tab === 'more') return !!(sec.querySelector('#yearInput') || sec.querySelector('#noteText') || sec.querySelector('#pdfBtn'));
  return g === tab;
}
function openDrawer(tab){
  document.body.classList.add('drawer-open');
  document.querySelectorAll('.sidebar .sec').forEach(s => {
    s.classList.toggle('show', secBelongsTo(s, tab));
  });
  document.querySelectorAll('.m-nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const sb = document.getElementById('sidebar');
  if(sb) sb.scrollTop = 0;
}
function closeDrawer(){
  document.body.classList.remove('drawer-open');
  document.querySelectorAll('.m-nav button').forEach(b => b.classList.remove('on'));
}

function syncMobilePageBar(){
  const lab = document.getElementById('mPageLabel');
  if(lab) lab.textContent = S.page === 0 ? '封面' : (MONTH_CN[S.page - 1] + '月');
}

function initMobile(){
  const nav = document.getElementById('mNav');
  const scrim = document.getElementById('mScrim');
  const handle = document.getElementById('drawerHandle');

  // 底部导航：点当前项收起，点其它项打开对应分组
  if(nav){
    nav.addEventListener('click', e => {
      const b = e.target.closest('button');
      if(!b) return;
      const tab = b.dataset.tab;
      if(document.body.classList.contains('drawer-open') && b.classList.contains('on')){
        closeDrawer();
        return;
      }
      openDrawer(tab);
    });
  }
  if(scrim) scrim.addEventListener('click', closeDrawer);
  if(handle) handle.addEventListener('click', closeDrawer);

  // 顶部导出按钮
  const exp = document.getElementById('mExport');
  if(exp) exp.addEventListener('click', () => {
    document.body.classList.remove('print-single');
    setTimeout(() => window.print(), 60);
  });

  // 底部翻页
  const prev = document.getElementById('mPrev');
  const next = document.getElementById('mNext');
  if(prev) prev.addEventListener('click', () => { setPage(S.page - 1); syncMobilePageBar(); });
  if(next) next.addEventListener('click', () => { setPage(S.page + 1); syncMobilePageBar(); });

  // 缩放滑块：封面 / 当前页
  const cz = document.getElementById('coverZoom');
  if(cz) cz.addEventListener('input', e => {
    const c = cfgOf('cover');
    c.zoom = +e.target.value;
    document.getElementById('coverZoomVal').textContent = c.zoom + '%';
    const wrap = document.querySelector('.page.cover .photo-wrap');
    if(wrap) applyPhotoStyle('cover', wrap);
    saveState();
  });
  const mz = document.getElementById('mZoom');
  if(mz) mz.addEventListener('input', e => {
    const key = S.page === 0 ? 'cover' : S.page;
    const c = cfgOf(key);
    c.zoom = +e.target.value;
    document.getElementById('mZoomVal').textContent = c.zoom + '%';
    const wrap = document.querySelector('.page.on .photo-wrap');
    if(wrap) applyPhotoStyle(key, wrap);
    saveState();
  });

  // 双指捏合缩放（pointer events）：记录两指距离，变化时改 zoom
  let pinch = null;
  stack.addEventListener('pointerdown', e => {
    if(e.pointerType === 'touch'){
      activePointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if(activePointers.size === 2){
        const pts = [...activePointers.values()];
        pinch = {dist:Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), startZoom:currentZoom()};
        drag = null; ndrag = null;   // 双指时取消单指拖动
      }
    }
  }, true);
  stack.addEventListener('pointermove', e => {
    if(e.pointerType === 'touch' && activePointers.has(e.pointerId)){
      activePointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if(pinch && activePointers.size === 2){
        const pts = [...activePointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        setCurrentZoom(clamp(pinch.startZoom * d / Math.max(1, pinch.dist), 100, 260));
        e.preventDefault();
      }
    }
  }, true);
  const endPinch = e => {
    if(e.pointerType === 'touch'){
      activePointers.delete(e.pointerId);
      if(activePointers.size < 2) pinch = null;
    }
  };
  stack.addEventListener('pointerup', endPinch, true);
  stack.addEventListener('pointercancel', endPinch, true);

  // 长按复位（替代桌面双击）：在图片/备注栏上按住 550ms
  let holdTimer = null;
  stack.addEventListener('pointerdown', e => {
    if(e.pointerType !== 'touch') return;
    const wrap = e.target.closest('.photo-wrap');
    const nb = e.target.closest('.mnotes');
    if(!wrap && !nb) return;
    holdTimer = setTimeout(() => {
      if(nb){ S.notesDx = 0; S.notesDy = 0; applyNotesOffset(); saveState(); toast('备注栏已复位'); }
      else if(wrap && S.photos[wrap.dataset.key]){
        const c = cfgOf(wrap.dataset.key);
        c.x = 50; c.y = 50; c.zoom = baseZoom();
        applyPhotoStyle(wrap.dataset.key, wrap); syncUI(); saveState();
        toast('取景已复位');
      }
      drag = null; ndrag = null;
      holdTimer = null;
    }, 550);
  }, true);
  const cancelHold = () => { if(holdTimer){ clearTimeout(holdTimer); holdTimer = null; } };
  stack.addEventListener('pointerup', cancelHold, true);
  stack.addEventListener('pointercancel', cancelHold, true);
  stack.addEventListener('pointermove', e => {
    if(holdTimer && e.pointerType === 'touch'){
      // 移动超过阈值取消长按
      if(!holdTimer._sx){ holdTimer._sx = e.clientX; holdTimer._sy = e.clientY; }
      if(Math.hypot(e.clientX - holdTimer._sx, e.clientY - holdTimer._sy) > 10) cancelHold();
    }
  }, true);

  // 翻页时页码由 setPage() 内直接调用 syncMobilePageBar() 同步
}

const activePointers = new Map();
function currentZoom(){
  const key = S.page === 0 ? 'cover' : S.page;
  return cfgOf(key).zoom;
}
function setCurrentZoom(z){
  const key = S.page === 0 ? 'cover' : S.page;
  const c = cfgOf(key);
  c.zoom = z;
  const wrap = document.querySelector('.page.on .photo-wrap');
  if(wrap) applyPhotoStyle(key, wrap);
  syncUI();
  saveState();
}

/* =========================================================
   启动
   ========================================================= */
function toast(msg){
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('on'), 2200);
}

buildStaticUI();
bindSidebar();
applyTheme();
buildAll();
fit();
syncUI();
initMobile();
syncMobilePageBar();
setTimeout(fit, 120);
