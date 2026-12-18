/* KeepMe — Supabase version */
{
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const COLORS = ['#2F6FA3','#1D9E75','#E89B2C','#7F77DD','#D4537E','#F08A5D','#3C8DC9','#5E6B78'];
const OLD_COLORS = ['#3B7EA1','#4F7A63','#B7791F','#8A5A9E','#C05D5D','#2F8F8F','#5A6B7B','#7A6A3A'];
const NOTE_COLORS = [['','ไม่มีสี'],['peach','พีช'],['yellow','เหลือง'],['green','เขียว'],['blue','ฟ้า'],['purple','ม่วง'],['pink','ชมพู'],['gray','เทา']];
const EMOJIS = ['📁','🤖','📝','💼','🏥','🕋','📚','💡','🎨','🎬','▶️','📘','🛍️','✈️','🍳','💰','👨‍👩‍👦','🏠','💪','🎓','📊','🗂️','⭐','❤️'];
/* emoji guess from the board name, shown until the user picks one */
function guessEmoji(name){
  const n=(name||'').toLowerCase();
  const rules=[[/ai|เครื่องมือ|claude|gpt/,'🤖'],[/ประชุม/,'📝'],[/ศิริราช|siriraj|sicoe|dsc|โรงพยาบาล|แพทย์/,'🏥'],[/ฮัจ|อุมเราะ|อิสลาม|ศาสนา|มัสยิด/,'🕋'],[/youtube|วิดีโอ|คลิป/,'🎬'],[/facebook|เฟซ/,'📘'],[/ไฟล์|ออกแบบ|design|canva/,'🎨'],[/ความรู้|บทความ|เรียน|อ่าน/,'📚'],[/ช้อป|shop|ซื้อ/,'🛍️'],[/เที่ยว|travel|ทริป/,'✈️'],[/อาหาร|สูตร|ทำกับข้าว/,'🍳'],[/เงิน|การเงิน|ลงทุน/,'💰'],[/ลูก|ครอบครัว|บ้าน/,'🏠'],[/งาน|work/,'💼'],[/ไอเดีย|idea/,'💡']];
  for (const [re,e] of rules) if (re.test(n)) return e;
  return '📁';
}
const bEmoji = b => b?.emoji || guessEmoji(b?.name);
const bMark = b => `<i class="em" aria-hidden="true">${esc(b ? bEmoji(b) : '📥')}</i>`;
const PAGE = 24;
const S = { items: new Map(), boards: new Map(), view: {name:'home'}, q: '', limit: PAGE, mode: 'wait', draft: '', draftNote: '', thumbs: {}, pending: new Set(), dels: new Set(), cal: null, lastLoad: 0 };
const CFG = window.KEEPME_CONFIG || {};
const sb = window.supabase?.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
let USER = null;
const APP = 'KeepMe';

/* ---------- icons (inline SVG, no icon library) ---------- */
const ICONS = window.KM_ICONS || {};
const ico = (n, cls='ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||ICONS['circle']||''}</svg>`;
function icons(){ $$('[data-lucide]').forEach(el=>{ el.outerHTML = ico(el.dataset.lucide, el.getAttribute('class')||'ic'); }); }

/* ---------- sources ---------- */
const host = u => { try { return new URL(u).hostname.replace(/^www\.|^m\./,''); } catch { return ''; } };
function src(it){
  if (it.type === 'note') return it.task ? {c:'#1D9E75', i:'square-check', n:'งาน'} : {c:'#F08A5D', i:'sticky-note', n:'โน้ต'};
  const h = host(it.url), u = it.url || '';
  if (/facebook\.com|fb\.watch/.test(h)) return {c:'#1877F2', i:/\/(share\/[rv]|reel|videos?)\//.test(u)?'play':'bookmark', n:'Facebook'};
  if (/youtube\.com|youtu\.be/.test(h)) return {c:'#D93025', i:'play', n:'YouTube'};
  if (/tiktok\.com/.test(h)) return {c:'#111111', i:'music-2', n:'TikTok'};
  if (/drive\.google|docs\.google|1drv|mega\.nz|sharepoint/.test(h)) return {c:'#1E8E5A', i:/folders/.test(u)?'folder':'file-text', n:h.includes('google')?'Google':'ไฟล์'};
  if (/canva/.test(h)) return {c:'#00A0B0', i:'palette', n:'Canva'};
  if (/miro\.com/.test(h)) return {c:'#D9A400', i:'layout-grid', n:'Miro'};
  if (/claude\.ai/.test(h)) return {c:'#C96442', i:'sparkles', n:'Claude'};
  if (/shopee|amazon|lazada/.test(h)) return {c:'#E8572A', i:'shopping-bag', n:'ช้อปปิ้ง'};
  if (/maps\.app|google\.com\/maps/.test(h+u)) return {c:'#5A6B7B', i:'map-pin', n:'แผนที่'};
  return {c:'#5A6B7B', i:'link', n:h || 'ลิงก์'};
}
function guessTitle(url){
  const h = host(url), u = url;
  if (/facebook/.test(h)) return /\/(share\/r|reel)\//.test(u)?'Reel Facebook':/\/share\/v\//.test(u)?'วิดีโอ Facebook':'โพสต์ Facebook';
  if (/youtube|youtu\.be/.test(h)) return 'วิดีโอ YouTube';
  if (/canva/.test(h)) return 'งานออกแบบ Canva';
  if (/drive\.google/.test(h)) return /folders/.test(u)?'โฟลเดอร์ Google Drive':'ไฟล์ Google Drive';
  if (/docs\.google/.test(h)) return /forms/.test(u)?'แบบฟอร์ม Google Forms':/spreadsheets/.test(u)?'Google Sheets':'Google Docs';
  if (/shopee/.test(h)) return 'สินค้า Shopee';
  if (/tiktok/.test(h)) return 'วิดีโอ TikTok';
  if (/claude\.ai/.test(h)) return 'Artifact จาก Claude';
  return h || 'ลิงก์';
}
function embedOf(url, fbReal){
  if (!url) return null;
  let m;
  if ((m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/))) {
    const short = /shorts\//.test(url);
    return {src:`https://www.youtube.com/embed/${m[1]}?autoplay=1&playsinline=1`, ratio: short?'9/16':'16/9', kind:'YouTube'};
  }
  if ((m = url.match(/tiktok\.com\/.*\/video\/(\d+)/))) return {src:`https://www.tiktok.com/embed/v2/${m[1]}`, ratio:'9/16', kind:'TikTok'};
  if (/facebook\.com\/(share\/[rv]\/|reel\/|watch|.*\/videos\/)|fb\.watch/.test(url) && (fbReal || /facebook\.com\/(reel\/\d|watch|.*\/videos\/)/.test(url)))
    return {src:`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fbReal||url)}&show_text=false&autoplay=true`, ratio:'9/16', kind:'Facebook'};
  return null;
}
const ytId = u => (String(u||'').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)||[])[1];
const ytThumb = u => { const id=ytId(u); return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : ''; };
const isFbVideo = u => /facebook\.com\/(share\/[rv]\/|reel|watch)|fb\.watch/.test(u||'');
const wantsPreview = it => it.type!=='note' && (!it.imagePath || (isFbVideo(it.url) && !it.embedUrl)) && !ytId(it.url) && /^https?:/.test(it.url||'') && !/drive\.google|docs\.google|sharepoint|1drv|mega\.nz|eoffice|intranet|canva\.|miro\.com|^https?:\/\/10\./.test(it.url);
const noPreview = new Set();
const clip = (x,n) => { x=String(x||'').replace(/\s+/g,' ').trim(); return x.length>n ? x.slice(0,n-1).trim()+'…' : x; };
/* a title the app made up (not typed by the user) */
const GEN_RE = /^(Reel Facebook|โพสต์ Facebook|วิดีโอ Facebook|วิดีโอ YouTube|วิดีโอ TikTok|ลิงก์จาก .*|ลิงก์|Facebook|รายการใหม่)$/;
const isGenericTitle = it => !!it && it.type!=='note' && (!it.title || it.title===it.url || it.title===guessTitle(it.url) || GEN_RE.test(it.title.trim()));
const metaWanted = it => it && it.type!=='note' && /^https?:/.test(it.url||'') && !ytId(it.url) && !/drive\.google|docs\.google|sharepoint|1drv|mega\.nz|eoffice|intranet|^https?:\/\/(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(it.url);
/* use the title, caption and page name the link gives (never over what the user typed) */
function applyMeta(id, d){
  const cur=S.items.get(id); if(!cur || !d) return false;
  const next={...cur}; let ch=false;
  const desc=String(d.description||'').trim(), ttl=String(d.title||'').trim(), site=String(d.site||'').trim();
  const isFb=/facebook\.com|fb\.watch/.test(host(cur.url));
  const first=(desc.split('\n').map(x=>x.trim()).find(Boolean))||'';
  if (isGenericTitle(cur)){
    const pick = isFb ? (first || ttl) : (ttl || first);
    if (pick && !GEN_RE.test(pick)){ next.title=clip(pick, 90); ch=true; }
  }
  let body=desc; if (first && next.title===clip(first,90)) body=desc.split('\n').slice(desc.split('\n').findIndex(x=>x.trim())+1).join('\n').trim();
  if (!cur.note && body && clip(body,90)!==next.title){ next.note=body.length>700?body.slice(0,699)+'…':body; ch=true; }
  const who = isFb && ttl && ttl.length<60 && next.title!==clip(ttl,90) ? ttl : site;
  if (who && !cur.site && who!==next.title){ next.site=clip(who,60); ch=true; }
  if (ch) save('items', next, true);
  return ch;
}
async function fetchPreview(it, metaOnly){
  if (metaOnly ? !metaWanted(it) : (!wantsPreview(it) && !(isGenericTitle(it) && metaWanted(it)))) return false;
  if (noPreview.has(it.id)) return false;
  try {
    const { data, error } = await sb.functions.invoke('og-preview', { body: { url: it.url, id: it.id, meta_only: !!metaOnly || !wantsPreview(it) } });
    const cur = S.items.get(it.id); if (cur && data?.embed) cur.embedUrl = data.embed;
    const got = !error && applyMeta(it.id, data);
    if (error || !data?.ok){ noPreview.add(it.id); return got || !!data?.embed; }
    if (cur){ cur.imagePath = data.path; }
    await shrinkStored(data.path);
    const { data: su } = await sb.storage.from('images').createSignedUrl(data.path, 60*60*24);
    if (su?.signedUrl) S.thumbs[data.path] = {u:su.signedUrl, x:Date.now()+864e5};
    saveCache();
    return true;
  } catch(e){ noPreview.add(it.id); return false; }
}
let bulkRunning = false;
async function bulkPreview(list){
  if (bulkRunning) return; bulkRunning = true;
  const todo = list.filter(wantsPreview); let done=0, ok=0;
  if (!todo.length){ toast('ไม่มีรายการที่ต้องดึงรูปแล้ว'); bulkRunning=false; return; }
  const total = todo.length;
  toast(`กำลังดึงรูปตัวอย่าง 0/${total}…`);
  const worker = async () => { while (todo.length){ const it = todo.shift(); if (await fetchPreview(it)) ok++; done++; if (done%3===0) render(); const t=$('#toast'); t.classList.add('on'); t.textContent = `กำลังดึงรูปตัวอย่าง ${done}/${total}…`; } };
  await Promise.all([worker(), worker(), worker()]);
  render(); bulkRunning=false; toast(`ดึงรูปได้ ${ok} จาก ${total} รายการ`);
}
const TYPES = [
  {k:'all', n:'ทั้งหมด', i:'layout-grid', f:()=>true},
  {k:'video', n:'วิดีโอ & Reel', i:'play', f:it=>/youtube|youtu\.be|tiktok/.test(host(it.url)) || /facebook\.com\/(share\/[rv]|reel|watch)/.test(it.url||'')},
  {k:'post', n:'โพสต์', i:'bookmark', f:it=>/facebook\.com/.test(it.url||'') && !/\/(share\/[rv]|reel|watch)/.test(it.url)},
  {k:'file', n:'ไฟล์ & เอกสาร', i:'file-text', f:it=>/drive\.google|docs\.google|canva|1drv|mega\.nz|sharepoint|miro\.com/.test(host(it.url)) || /\.pdf($|\?)/i.test(it.url||'')},
  {k:'image', n:'มีรูป', i:'image', f:it=>!!it.imagePath},
  {k:'note', n:'โน้ต & งาน', i:'sticky-note', f:it=>it.type==='note'},
];

/* ---------- helpers ---------- */
const live = () => [...S.items.values()].filter(i => (i.status||'active') === 'active');
const byNew = (a,b) => (b.createdAt||'').localeCompare(a.createdAt||'') || (b.id||'').localeCompare(a.id||'');
const byTouched = (a,b) => ((b.updatedAt||b.createdAt||'')).localeCompare(a.updatedAt||a.createdAt||'');
const boardsSorted = () => [...S.boards.values()].sort((a,b)=>(a.order??99)-(b.order??99) || a.name.localeCompare(b.name,'th'));
const bName = id => S.boards.get(id)?.name || 'ยังไม่จัดบอร์ด';
const bColor = b => b?.color || COLORS[(boardsSorted().indexOf(b)+COLORS.length)%COLORS.length];
const LB_KEY='keepme-last-board';
const lastBoard = () => { try { const b=localStorage.getItem(LB_KEY)||''; return S.boards.has(b)?b:''; } catch(e){ return ''; } };
const rememberBoard = b => { try { localStorage.setItem(LB_KEY, b||''); } catch(e){} };
const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const pad = n => String(n).padStart(2,'0');
const iso = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today = () => iso(new Date());
const addDays = (s, n) => { const d=parseISO(s); d.setDate(d.getDate()+n); return iso(d); };
const parseISO = s => { const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||''); return m ? new Date(+m[1], m[2]-1, +m[3]) : new Date(s); };
const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TH_D = ['อา','จ','อ','พ','พฤ','ศ','ส'];
function fmtDate(s){
  if(!s) return '';
  const d = parseISO(s);
  return isNaN(d) ? '' : d.toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'});
}
const thShort = s => { const d=parseISO(s); return `${d.getDate()} ${TH_M[d.getMonth()]}`; };
function dueLabel(s){
  if (!s) return '';
  const t=today(), diff = Math.round((parseISO(s)-parseISO(t))/864e5);
  if (diff===0) return 'วันนี้'; if (diff===1) return 'พรุ่งนี้'; if (diff===-1) return 'เมื่อวาน';
  if (diff<0) return `${thShort(s)} (เลย ${-diff} วัน)`;
  if (diff<7) return `${['วันอาทิตย์','วันจันทร์','วันอังคาร','วันพุธ','วันพฤหัส','วันศุกร์','วันเสาร์'][parseISO(s).getDay()]} ${thShort(s)}`;
  return thShort(s);
}
const dueCls = s => !s ? '' : s<today() ? 'late' : s===today() ? 'now' : s<=addDays(today(),3) ? 'soon' : '';
function hl(text){
  const t = esc(text); if(!S.q.trim()) return t;
  const terms = S.q.trim().split(/\s+/).filter(Boolean).map(x=>esc(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  return terms.length ? t.replace(new RegExp('('+terms.join('|')+')','gi'),'<mark>$1</mark>') : t;
}
function matches(it){
  const terms = S.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if(!terms.length) return true;
  const hay = [it.title, it.note, it.url, bName(it.boardId), src(it).n, (it.tags||[]).join(' ')].join(' ').toLowerCase();
  return terms.every(t => hay.includes(t));
}
let toastT;
function toast(msg, undo){
  const el = $('#toast');
  el.innerHTML = esc(msg) + (undo ? ' <button type="button">เลิกทำ</button>' : '');
  if (undo) el.querySelector('button').onclick = () => { undo(); el.classList.remove('on'); };
  el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(()=>el.classList.remove('on'), undo?6000:2600);
}
function setSync(cls, text){ const el=$('#sync'); if(!el) return; el.className='sync '+cls; el.querySelector('span').textContent=text; }
const thumbOf = p => { const t=p && S.thumbs[p]; return t ? (typeof t==='string'?t:t.u) : ''; };

/* ---------- dates in text: "@พรุ่งนี้" → "@19/12" ---------- */
const MONTH_KEYS = ['มค','กพ','มีค','เมย','พค','มิย','กค','สค','กย','ตค','พย','ธค'];
const WD = [['อาทิตย์',0],['จันทร์',1],['อังคาร',2],['พุธ',3],['พฤหัสบดี',4],['พฤหัส',4],['ศุกร์',5],['เสาร์',6]];
const NAT_RE = /@(วันนี้|พรุ่งนี้|มะรืนนี้|มะรืน|สัปดาห์หน้า|อาทิตย์หน้า|อาทิตย์|จันทร์|อังคาร|พุธ|พฤหัสบดี|พฤหัส|ศุกร์|เสาร์|(\d{1,2})\s?(ม\.?ค\.?|ก\.?พ\.?|มี\.?ค\.?|เม\.?ย\.?|พ\.?ค\.?|มิ\.?ย\.?|ก\.?ค\.?|ส\.?ค\.?|ก\.?ย\.?|ต\.?ค\.?|พ\.?ย\.?|ธ\.?ค\.?)(?:\s?(\d{2,4}))?)/g;
function natToISO(word, dd, mon, yy){
  const t = new Date(); t.setHours(0,0,0,0);
  if (word==='วันนี้') return iso(t);
  if (word==='พรุ่งนี้') { t.setDate(t.getDate()+1); return iso(t); }
  if (/^มะรืน/.test(word)) { t.setDate(t.getDate()+2); return iso(t); }
  if (word==='สัปดาห์หน้า' || word==='อาทิตย์หน้า') { const k=(8-t.getDay())%7||7; t.setDate(t.getDate()+k); return iso(t); }
  const w = WD.find(x=>x[0]===word); if (w){ const k=(w[1]-t.getDay()+7)%7; t.setDate(t.getDate()+k); return iso(t); }
  if (dd && mon){ const mi = MONTH_KEYS.indexOf(mon.replace(/\./g,'')); if (mi<0) return ''; return fixYear(+dd, mi+1, yy); }
  return '';
}
function fixYear(d, m, yy){
  let y;
  if (yy){ y=+yy; if (y<100) y = y>=50 ? 2500+y-543 : 2000+y; else if (y>2400) y-=543; }
  else { y=new Date().getFullYear(); const c=new Date(y, m-1, d); if (c < new Date(Date.now()-90*864e5)) y++; }
  const dt=new Date(y, m-1, d); return (dt.getMonth()===m-1) ? iso(dt) : '';
}
const shortTok = s => { const d=parseISO(s), y=d.getFullYear(), cy=new Date().getFullYear(); return `@${d.getDate()}/${d.getMonth()+1}` + (Math.abs(y-cy)>0 && !(y===cy+1 && d.getMonth()<3) ? `/${(y+543)%100}` : ''); };
function normalizeText(s){
  return s.replace(NAT_RE, (all, word, dd, mon, yy) => { const r=natToISO(word, dd, mon, yy); return r ? shortTok(r) : all; })
          .replace(/^(\s*)(?:- )?\[ \]\s?/gm, '$1☐ ').replace(/^(\s*)(?:- )?\[[xX]\]\s?/gm, '$1☑ ');
}
const TOK_RE = /@(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?!\d)/;
const dueInText = s => { const m=TOK_RE.exec(s||''); return m ? fixYear(+m[1], +m[2], m[3]) : ''; };

/* ---------- checklist lines ---------- */
const CB_RE = /^(\s*)([☐☑])\s?(.*)$/;
const OWN_RE = /👤\s*([^@\n🔗]+?)\s*(?=@\d|\[\[|🔗|$)/;
const ownerIn = s => ((OWN_RE.exec(s||'')||[])[1]||'').trim();
const cleanTask = s => (s||'').replace(TOK_RE,'').replace(OWN_RE,'').replace(/🔗/g,'').replace(/\s+/g,' ').trim();
function checkLines(note){
  const out=[]; (note||'').split('\n').forEach((l,i)=>{ const m=CB_RE.exec(l); if(m && m[3].trim()) out.push({i, done:m[2]==='☑', text:m[3], due:dueInText(m[3]), linked:/🔗/.test(m[3])}); });
  return out;
}
const isMeeting = it => { if (!it || it.type!=='note' || it.task) return false; const b=S.boards.get(it.boardId); return (b && b.name==='ประชุม') || /^📅/.test(it.note||''); };
const progress = it => { const c=checkLines(it.note); return c.length ? {done:c.filter(x=>x.done).length, all:c.length} : null; };
function toggleLine(id, i){
  const it=S.items.get(id); if(!it) return;
  const ls=(it.note||'').split('\n'); const m=CB_RE.exec(ls[i]||''); if(!m) return;
  ls[i] = m[1] + (m[2]==='☐'?'☑':'☐') + ' ' + m[3];
  save('items', {...it, note: ls.join('\n')});
  if (/🔗/.test(m[3])){ const tk=live().find(x=>x.src===id && x.title===cleanTask(m[3])); if (tk) save('items', {...tk, task: m[2]==='☐'?'done':'todo'}, true); }
}
/* a meeting line becomes a tracked task (once — no duplicates) */
function promote(id, i){
  const it=S.items.get(id); if(!it) return;
  const ls=(it.note||'').split('\n'); const m=CB_RE.exec(ls[i]||''); if(!m) return;
  const title=cleanTask(m[3])||'งาน';
  let tk=live().find(x=>x.src===id && x.title===title);
  if (!tk){ tk={id:uid('n'), type:'note', url:'', title, note:'', tags:[], boardId:it.boardId, status:'active', source:APP, imagePath:'', pinned:false, color:'',
      task: m[2]==='☑'?'done':'todo', due:dueInText(m[3]), owner:ownerIn(m[3]), src:id, createdAt:new Date().toISOString()};
    save('items', tk, true); }
  if (!/🔗/.test(m[3])){ ls[i]=ls[i].replace(/\s*$/,' 🔗'); save('items', {...it, note:ls.join('\n')}, true); }
  render(); dlgFollow(tk.id);
}
/* keep the meeting's checkbox in step with its tracked task */
function syncSrcLine(tk){
  const src=tk?.src && S.items.get(tk.src); if(!src) return;
  const ls=(src.note||'').split('\n'); let ch=false; const want=tk.task==='done'?'☑':'☐';
  ls.forEach((l,k)=>{ const m=CB_RE.exec(l); if(m && /🔗/.test(m[3]) && cleanTask(m[3])===tk.title && m[2]!==want){ ls[k]=m[1]+want+' '+m[3]; ch=true; } });
  if (ch) save('items', {...src, note:ls.join('\n')}, true);
}
/* all open/closed tasks: checklist lines + task items */
function allTasks(includeDone){
  const out=[];
  live().forEach(it=>{
    const mt=isMeeting(it);
    checkLines(it.note).forEach(c=>{ if(c.linked) return; if(includeDone || !c.done) out.push({kind:'line', it, i:c.i, text:cleanTask(c.text)||'(ไม่มีข้อความ)', done:c.done, due:c.due||'', owner:ownerIn(c.text), meeting:mt}); });
    if (it.task && (includeDone || it.task!=='done')) out.push({kind:'item', it, text:it.title||'งาน', done:it.task==='done', due:it.due||'', owner:it.owner||'', src:it.src||'', meeting:!!it.src});
  });
  return out;
}
const openTaskCount = () => allTasks(false).length;

/* ---------- local cache (instant open) ---------- */
const CACHE_KEY='keepme-cache-v1';
let cacheT;
function saveCache(){
  clearTimeout(cacheT);
  cacheT = setTimeout(()=>{ try {
    const now=Date.now(), th={}; Object.entries(S.thumbs).forEach(([k,v])=>{ if(v && typeof v==='object' && v.x>now+36e5) th[k]=v; });
    localStorage.setItem(CACHE_KEY, JSON.stringify({uid:USER?.id||S.cacheUid||'', boards:[...S.boards.values()], items:[...S.items.values()], thumbs:th, pending:[...S.pending], dels:[...S.dels]}));
  } catch(e){} }, 400);
}
function readCache(){
  try { const c=JSON.parse(localStorage.getItem(CACHE_KEY)||'null'); if(!c) return false;
    S.cacheUid=c.uid; S.boards=new Map(c.boards.map(b=>[b.id,b])); S.items=new Map(c.items.map(i=>[i.id,i])); S.thumbs=c.thumbs||{}; S.pending=new Set(c.pending||[]); S.dels=new Set(c.dels||[]);
    S.mode='ready'; return true; } catch(e){ return false; }
}

/* ---------- data: Supabase ---------- */
const SYS = t => t==='pin' || /^(task|due|bg|who|src|site):/.test(t);
const toItem = r => { const tg=r.tags||[]; const get=p=>(tg.find(t=>t.startsWith(p))||'').slice(p.length);
  return {id:r.id, boardId:r.board_id||'', type:r.type||'link', url:r.url||'', title:r.title||'', note:r.note||'', tags:tg.filter(t=>!SYS(t)), pinned:tg.includes('pin'), task:get('task:'), due:get('due:'), color:get('bg:'), owner:get('who:'), src:get('src:'), site:get('site:'), imagePath:r.image_path||'', embedUrl:r.embed_url||'', status:r.status||'active', source:r.source||'', createdAt:r.created_at||'', updatedAt:r.updated_at||''}; };
const fromItem = i => ({id:i.id, board_id:i.boardId||null, type:i.type, url:i.url, title:i.title, note:i.note,
  tags:[...(i.tags||[]).filter(t=>!SYS(t)), ...(i.pinned?['pin']:[]), ...(i.task?['task:'+i.task]:[]), ...(i.due?['due:'+i.due]:[]), ...(i.color?['bg:'+i.color]:[]), ...(i.owner?['who:'+i.owner]:[]), ...(i.src?['src:'+i.src]:[]), ...(i.site?['site:'+i.site]:[])],
  image_path:i.imagePath||null, embed_url:i.embedUrl||null, status:i.status||'active', source:i.source||null, created_at:i.createdAt||new Date().toISOString(), updated_at:i.updatedAt||new Date().toISOString()});
const parseIcon = s => { if (s && s[0]==='{') { try { const o=JSON.parse(s); return {emoji:o.e||'', cover:o.c||''}; } catch(e){} } return {emoji: s && s!=='folder' && !/^[a-z-]+$/.test(s) ? s : '', cover:''}; };
const toBoard = r => { const ic=parseIcon(r.icon); const oi=OLD_COLORS.indexOf(r.color); return {id:r.id, name:r.name, color: oi>=0 ? COLORS[oi] : r.color, emoji:ic.emoji, cover:ic.cover, order:r.sort, createdAt:r.created_at}; };
const fromBoard = b => ({id:b.id, name:b.name, color:b.color||null, icon: (b.emoji||b.cover) ? JSON.stringify({e:b.emoji||'', c:b.cover||''}) : 'folder', sort:b.order??null, updated_at:new Date().toISOString()});

let loading=false;
async function loadAll(){
  if (loading) return; loading=true;
  setSync('', S.items.size ? 'กำลังอัปเดต…' : 'กำลังโหลด…');
  const [bi, it] = await Promise.all([ sb.from('boards').select('*'), sb.from('items').select('*').limit(10000) ]);
  loading=false; S.lastLoad=Date.now();
  if (bi.error || it.error){ setSync('err','ออฟไลน์ — ใช้ข้อมูลในเครื่อง'); if(!S.items.size){ S.mode='slow'; render(); } return; }
  const local = S.items;
  S.boards = new Map(bi.data.map(r=>[r.id,toBoard(r)]));
  S.items = new Map(it.data.map(r=>[r.id,toItem(r)]));
  // deletes made offline: keep them gone, and send them again
  for (const k of S.dels){ const [col,id]=k.split('|'); (col==='boards'?S.boards:S.items).delete(id); }
  flushDels();
  // keep edits that never reached the server, and send them again
  for (const id of [...S.pending]){ const l=local.get(id); if(l){ S.items.set(id,l); push('items', l); } else S.pending.delete(id); }
  S.mode='ready'; setSync('ok','ซิงก์ทุกเครื่องแล้ว'); saveCache(); render(); loadThumbs(); shrinkOldImages();
}
async function push(col, obj){
  const row = col==='items' ? fromItem(obj) : fromBoard(obj);
  if (col==='items') S.pending.add(obj.id);
  const { error } = await sb.from(col).upsert(row);
  if (error){ setSync('err','ยังไม่ได้ซิงก์ — จะลองใหม่'); scheduleRetry(); return false; }
  if (col==='items' && S.items.get(obj.id)===obj) S.pending.delete(obj.id);
  if (!S.pending.size) setSync('ok','ซิงก์ทุกเครื่องแล้ว');
  saveCache(); return true;
}
let retryT;
function scheduleRetry(){ clearTimeout(retryT); retryT=setTimeout(()=>{ if (S.dels.size) flushDels(); [...S.pending].forEach(id=>{ const it=S.items.get(id); if(it) push('items', it); else S.pending.delete(id); }); }, 8000); }
addEventListener('online', scheduleRetry);
async function save(col, obj, quiet){
  if (col==='items') obj = {...obj, updatedAt:new Date().toISOString()};
  (col==='items'?S.items:S.boards).set(obj.id, obj); saveCache();
  if (!quiet) render();
  return push(col, obj);
}
async function remove(col, id){
  const it = col==='items' ? S.items.get(id) : null;
  (col==='items'?S.items:S.boards).delete(id); S.pending.delete(id);
  const key=col+'|'+id; S.dels.add(key); saveCache(); render();
  let error; try { ({ error } = await sb.from(col).delete().eq('id', id)); } catch(e){ error=e; }
  if (error){ setSync('err','ลบในเครื่องแล้ว — จะลบบนเซิร์ฟเวอร์เมื่อออนไลน์'); scheduleRetry(); return; }
  S.dels.delete(key); saveCache();
  if (it?.imagePath) sb.storage.from('images').remove([it.imagePath]);
}
async function flushDels(){
  for (const key of [...S.dels]){ const [col,id]=key.split('|');
    try { const { error } = await sb.from(col).delete().eq('id', id); if (!error){ S.dels.delete(key); saveCache(); } } catch(e){} }
  if (!S.dels.size && !S.pending.size) setSync('ok','ซิงก์ทุกเครื่องแล้ว');
}
async function loadThumbs(){
  const now=Date.now();
  const need = [...new Set([...[...S.items.values()].map(i=>i.imagePath), ...[...S.boards.values()].map(b=>b.cover)].filter(p=>p && !(S.thumbs[p]?.x > now+36e5)))];
  if (!need.length) return;
  for (let k=0; k<need.length; k+=100){
    const { data } = await sb.storage.from('images').createSignedUrls(need.slice(k,k+100), 60*60*24);
    (data||[]).forEach(d=>{ if(d.signedUrl) S.thumbs[d.path]={u:d.signedUrl, x:now+864e5}; });
  }
  saveCache(); render();
}
/* images: small JPEG (max 720px) — cards are ~300px wide */
async function toSmallJpeg(blobOrFile){
  const bmp = await createImageBitmap(blobOrFile);
  const sc = Math.min(1, 720/Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width=Math.round(bmp.width*sc); c.height=Math.round(bmp.height*sc);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  return new Promise(r=>c.toBlob(r,'image/jpeg',0.72));
}
async function uploadImage(file, itemId){
  const blob = await toSmallJpeg(file);
  const path = `${USER.id}/${itemId}-${Date.now().toString(36)}.jpg`;
  const { error } = await sb.storage.from('images').upload(path, blob, {contentType:'image/jpeg', upsert:true});
  if (error) throw error;
  S.thumbs[path] = URL.createObjectURL(blob);
  return path;
}
async function shrinkStored(path, size){
  try {
    if (size && size < 70000) return;
    const { data, error } = await sb.storage.from('images').download(path); if (error || !data) return;
    if (data.size < 70000) return;
    const small = await toSmallJpeg(data); if (!small || small.size >= data.size*0.9) return;
    await sb.storage.from('images').upload(path, small, {contentType:'image/jpeg', upsert:true, cacheControl:'31536000'});
  } catch(e){}
}
/* one-time per device: shrink the big preview images saved before */
async function shrinkOldImages(){ try { await shrinkOld2(); } catch(e){} }
async function shrinkOld2(){
  try { if (localStorage.getItem('keepme-shrunk-v1')) return; } catch(e){ return; }
  const { data, error } = await sb.storage.from('images').list(USER.id, {limit:1000}); if (error || !data) return;
  const big = data.filter(f=>(f.metadata?.size||0) > 70000).map(f=>({p:`${USER.id}/${f.name}`, s:f.metadata.size}));
  const w = async()=>{ while(big.length){ const f=big.shift(); await shrinkStored(f.p, f.s); } };
  await Promise.all([w(), w()]);
  try { localStorage.setItem('keepme-shrunk-v1', '1'); } catch(e){}
}

/* ---------- sidebar ---------- */
function renderSide(){
  const v=S.view, L=live();
  const main=[
    {go:'home', n:'หน้าแรก', i:'home'},
    {go:'tasks', n:'งาน', i:'square-check', c:openTaskCount()},
    {go:'pinned', n:'ปักหมุด', i:'pin', c:L.filter(i=>i.pinned).length},
    {go:'archive', n:'เก็บถาวร', i:'archive', c:[...S.items.values()].filter(i=>i.status==='archived').length},
    {go:'trash', n:'ถังขยะ', i:'trash-2', c:[...S.items.values()].filter(i=>i.status==='trashed').length},
  ];
  $('#sideMain').innerHTML = main.map(m=>`<button class="nav ${v.name===m.go?'on':''}" data-go="${m.go}">${ico(m.i)}<span>${m.n}</span>${m.c?`<em>${m.c}</em>`:''}</button>`).join('');
  $('#sideTypes').innerHTML = TYPES.map(t=>`<button class="nav ${v.name==='list'&&v.type===t.k&&!v.board?'on':''}" data-type="${t.k}">${ico(t.i)}<span>${t.n}</span><em>${L.filter(t.f).length}</em></button>`).join('');
  const un = L.filter(i=>!S.boards.has(i.boardId)).length;
  $('#sideBoards').innerHTML = boardsSorted().map(b=>`<button class="nav ${v.board===b.id?'on':''}" data-board="${esc(b.id)}">${bMark(b)}<span>${esc(b.name)}</span><em>${L.filter(i=>i.boardId===b.id).length}</em></button>`).join('')
    + (un?`<button class="nav ${v.board==='__none'?'on':''}" data-board="__none"><i class="dot" style="background:var(--ln)"></i><span>ยังไม่จัดบอร์ด</span><em>${un}</em></button>`:'');
  $$('#bnav [data-go]').forEach(b=>b.classList.toggle('on', b.dataset.go===v.name || (b.dataset.go==='all' && v.name==='list' && v.type==='all' && !v.board)));
}

/* ---------- rendering notes ---------- */
function inlineFmt(s){
  let t = esc(s);
  t = t.replace(/\[\[([^\]\n]{1,120})\]\]/g, (a,n)=>`<button type="button" class="wl" data-act="openTitle" data-t="${n}">${n}</button>`);
  t = t.replace(/(https?:\/\/[^\s<]+)/g, u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u.length>40?u.slice(0,38)+'…':u}</a>`);
  t = t.replace(/@(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?!\d)/g, (a,d,m,y)=>{ const s=fixYear(+d,+m,y); return s?`<span class="due ${dueCls(s)}">${ico('calendar','ic xs')}${dueLabel(s)}</span>`:a; });
  if (S.q.trim()) { const terms=S.q.trim().split(/\s+/).map(x=>esc(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')); t=t.replace(new RegExp('(?![^<]*>)('+terms.join('|')+')','gi'),'<mark>$1</mark>'); }
  return t;
}
function noteHtml(it, max){
  const ls=(it.note||'').split('\n'); let out=[], n=0;
  for (let i=0;i<ls.length;i++){
    const l=ls[i]; if (max && n>=max){ out.push(`<div class="nl more-l">…</div>`); break; }
    const m=CB_RE.exec(l);
    if (m) out.push(`<div class="nl cbl ${m[2]==='☑'?'done':''}"><button type="button" class="cb" data-act="tick" data-id="${esc(it.id)}" data-i="${i}" aria-label="${m[2]==='☑'?'ยกเลิกติ๊ก':'ติ๊กว่าเสร็จ'}">${ico(m[2]==='☑'?'square-check':'square')}</button><span>${inlineFmt(m[3])}</span></div>`);
    else if (/^##\s/.test(l)) out.push(`<div class="nl h">${inlineFmt(l.slice(3))}</div>`);
    else if (/^─{3,}|^-{3,}$/.test(l)) out.push(`<hr>`);
    else out.push(`<div class="nl">${l.trim()?inlineFmt(l):'&nbsp;'}</div>`);
    if (l.trim()) n++;
  }
  return out.join('');
}

/* ---------- views ---------- */
function boardOptions(sel){
  return `<option value="">ยังไม่จัดบอร์ด</option>` + boardsSorted().map(b=>`<option value="${esc(b.id)}" ${b.id===sel?'selected':''}>${esc(b.name)}</option>`).join('');
}
function boardCard(b){
  const its = live().filter(i=>i.boardId===b.id).sort(byNew);
  const withImg = its.filter(i=>thumbOf(i.imagePath) || ytId(i.url));
  const cov = [0,1,2,3].map(k=>{
    const im = withImg[k]; if (im) return `<div style="background:var(--sf2)"><img src="${esc(thumbOf(im.imagePath)||ytThumb(im.url))}" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;border-radius:8px"></div>`;
    const it=its[k]; if(!it) return `<div class="empty">${k===0&&!its.length?ico('plus'):''}</div>`; const s=src(it); return `<div style="background:${s.c}">${ico(s.i)}</div>`; }).join('');
  const cv = thumbOf(b.cover);
  if (cv) return `<button class="bcard" data-board="${esc(b.id)}"><div class="cover one"><img src="${esc(cv)}" alt="" loading="lazy" decoding="async"></div><h3>${bMark(b)}${esc(b.name)}</h3><p>${its.length} รายการ${its[0]?' · ล่าสุด '+fmtDate(its[0].createdAt):''}</p></button>`;
  return `<button class="bcard" data-board="${esc(b.id)}"><div class="cover">${cov}</div><h3>${bMark(b)}${esc(b.name)}</h3><p>${its.length} รายการ${its[0]?' · ล่าสุด '+fmtDate(its[0].createdAt):''}</p></button>`;
}
const TASK_N = {todo:'ต้องทำ', doing:'กำลังทำ', wait:'รอ/ติดขัด', done:'เสร็จ'};
function itemCard(it){
  const s=src(it), url=safeUrl(it.url), st=it.status||'active', emb=embedOf(url, it.embedUrl), img = thumbOf(it.imagePath) || ytThumb(url);
  const isNote = it.type==='note';
  const title = url ? `<a class="t" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${hl(it.title||guessTitle(it.url))}</a>` : `<button type="button" class="t" data-act="open" data-id="${esc(it.id)}">${hl(it.title||'โน้ต')}</button>`;
  const pg = isNote && progress(it);
  const badges = [
    it.pinned?`<span class="bdg pin">${ico('pin','ic xs')}ปักหมุด</span>`:'',
    it.task?`<span class="bdg st-${it.task}">${TASK_N[it.task]||''}</span>`:'',
    it.due?`<span class="due ${it.task==='done'?'':dueCls(it.due)}">${ico('calendar','ic xs')}${dueLabel(it.due)}</span>`:'',
    pg?`<span class="bdg prog ${pg.done===pg.all?'full':''}">${ico('square-check','ic xs')}เสร็จ ${pg.done}/${pg.all}</span>`:'',
  ].join('');
  const meta = [!isNote?`<span>${hl(it.site||host(it.url))}</span>`:'', `<span>${fmtDate(it.createdAt)}</span>`, `<span class="bd">${esc(bName(it.boardId))}</span>`].filter(Boolean).join('');
  const thumb = img ? `<div class="thumb" ${emb?`data-act="play" data-id="${esc(it.id)}"`:`data-act="zoom" data-id="${esc(it.id)}"`}><img src="${esc(img)}" alt="" loading="lazy" decoding="async">${emb?`<span class="play">${ico('play','ic')} ดูคลิป</span>`:''}</div>` : '';
  const vbtn = !img && emb && st!=='trashed' ? `<button class="vbtn" data-act="play" data-id="${esc(it.id)}">${ico('play','ic')}ดูตัวอย่าง</button>` : '';
  const body = it.note ? (isNote ? `<div class="nbody">${noteHtml(it, 8)}</div>` : `<p class="note">${hl(it.note)}</p>`) : '';
  const acts = st==='trashed'
    ? `<button data-act="restore" data-id="${esc(it.id)}" aria-label="กู้คืน" title="กู้คืน">${ico('rotate-ccw')}</button><span class="sp"></span><button data-act="purge" data-id="${esc(it.id)}" aria-label="ลบถาวร" title="ลบถาวร">${ico('trash-2')}</button>`
    : `${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="เปิดลิงก์" title="เปิดลิงก์">${ico('external-link')}</a><button data-act="copy" data-id="${esc(it.id)}" aria-label="คัดลอกลิงก์" title="คัดลอกลิงก์">${ico('copy')}</button>`:''}<button data-act="${isNote?'open':'edit'}" data-id="${esc(it.id)}" aria-label="แก้ไข" title="แก้ไข">${ico('pencil')}</button><button data-act="pin" data-id="${esc(it.id)}" aria-label="${it.pinned?'เลิกปักหมุด':'ปักหมุด'}" title="${it.pinned?'เลิกปักหมุด':'ปักหมุด'}" class="${it.pinned?'on':''}">${ico(it.pinned?'pin-off':'pin')}</button><span class="sp"></span>`
      + (st==='archived'?`<button data-act="restore" data-id="${esc(it.id)}" aria-label="ย้ายกลับ" title="ย้ายกลับ">${ico('rotate-ccw')}</button>`:`<button data-act="archive" data-id="${esc(it.id)}" aria-label="เก็บถาวร" title="เก็บถาวร">${ico('archive')}</button>`)
      + `<button data-act="trash" data-id="${esc(it.id)}" aria-label="ย้ายไปถังขยะ" title="ย้ายไปถังขยะ">${ico('trash-2')}</button>`;
  return `<article class="card ${img?'hasimg':''} ${isNote?'isnote':''} ${it.color?'nc-'+esc(it.color):''}">${thumb}<div class="src" style="background:${s.c}">${ico(s.i)}</div><div><div>${title}</div><div class="meta">${meta}</div>${badges?`<div class="badges">${badges}</div>`:''}${body}${vbtn}</div><div class="acts">${acts}</div></article>`;
}
function itemGrid(list, emptyMsg){
  if(!list.length) return `<div class="empty-st">${ico(S.q?'search':'inbox')}<h3>${S.q?'ไม่พบรายการที่ตรงกับ “'+esc(S.q)+'”':'ยังไม่มีรายการ'}</h3><div>${emptyMsg||'วางลิงก์หรือพิมพ์โน้ตเพื่อเริ่มบันทึก'}</div></div>`;
  const shown = list.slice(0, S.limit);
  const hasImg = shown.some(i=>i.imagePath || ytId(i.url));
  return `<div class="items ${hasImg?'grid-img':''}">${shown.map(itemCard).join('')}</div>` + (list.length>S.limit?`<div class="more" id="moreSentinel"><button class="btn s" data-act="more">แสดงเพิ่ม (${list.length-S.limit})</button></div>`:'');
}
function typeChips(base, mobileOnly){
  const t = S.view.type||'all';
  return `<div class="chips ${mobileOnly?'mo':''}">${TYPES.map(x=>`<button class="chip ${t===x.k?'on':''}" data-chip="${x.k}">${x.n} <em>${base.filter(x.f).length}</em></button>`).join('')}</div>`;
}
function capture(){
  const v=S.view, sel = v.board && v.board!=='__none' ? v.board : lastBoard();
  const hasUrl = /https?:\/\//.test(S.draft);
  return `<form class="cap" id="qsForm">
    <label class="sr" for="qsText">ลิงก์หรือข้อความ</label>
    <div class="caprow"><textarea id="qsText" rows="1" placeholder="วางลิงก์ หรือ จดอะไรก็ได้…" enterkeyhint="done">${esc(S.draft)}</textarea><label class="capcam" title="แนบรูปแคปหน้าจอ" aria-label="แนบรูป">${ico('image-plus')}<input type="file" accept="image/*" id="qsImg" hidden></label><button class="btn ac capbtn" type="submit" aria-label="บันทึก">${ico('plus')}<span>บันทึก</span></button></div>
    <div class="capx ${S.draft?'on':''}" id="capx">
      <input id="qsNote" class="qnote ${hasUrl?'':'hide'}" placeholder="จดสั้นๆ ว่าเกี่ยวกับอะไร เช่น AI ทำสไลด์" value="${esc(S.draftNote||'')}">
      <span class="capimg ${S.capImg?'':'hide'}" id="capImg">${S.capImg?`<img src="${esc(S.capImgUrl||'')}" alt="">รูปแนบ <button type="button" data-act="capImgX" aria-label="เอารูปออก">${ico('x','ic xs')}</button>`:''}</span>
      <label class="sr" for="qsBoard">บอร์ด</label><select id="qsBoard">${boardOptions(sel)}</select>
    </div>
    <div class="quick">
      <button type="button" class="qk mt" data-act="meeting">${ico('notebook-pen')}จดประชุม</button>
      <button type="button" class="qk tk" data-act="newTask">${ico('square-check')}งานใหม่</button>
      <button type="button" class="qk" data-act="newNote">${ico('sticky-note')}โน้ตใหม่</button>
      <button type="button" class="qk" data-act="pasteQs">${ico('clipboard')}วาง</button>
    </div></form>`;
}
function taskRow(t, showSrc=true){
  const key = t.kind==='line' ? `data-act="tick" data-id="${esc(t.it.id)}" data-i="${t.i}"` : `data-act="tickItem" data-id="${esc(t.it.id)}"`;
  return `<div class="trow ${t.done?'done':''}"><button type="button" class="cb" ${key} aria-label="${t.done?'ยกเลิกติ๊ก':'ติ๊กว่าเสร็จ'}">${ico(t.done?'square-check':'square')}</button>
    <div class="tx"><div class="tt">${inlineFmt(t.text)}</div><div class="ts">${t.due?`<span class="due ${t.done?'':dueCls(t.due)}">${ico('calendar','ic xs')}${dueLabel(t.due)}</span>`:''}${t.kind==='item'&&!t.done&&t.it.task&&t.it.task!=='todo'?`<span class="bdg st-${esc(t.it.task)}">${TASK_N[t.it.task]||''}</span>`:''}${t.owner?`<span class="own">👤 ${esc(t.owner)}</span>`:''}${showSrc&&t.kind==='line'?`<button type="button" class="from" data-act="open" data-id="${esc(t.it.id)}">${t.meeting?'📝 ':''}${esc(t.it.title||'โน้ต')}</button>`:''}${t.kind==='item'&&t.src&&S.items.has(t.src)?`<button type="button" class="from" data-act="open" data-id="${esc(t.src)}">📝 ดูต้นฉบับประชุม</button>`:''}${t.kind==='item'&&!t.src?`<button type="button" class="from" data-act="open" data-id="${esc(t.it.id)}">เปิดงาน</button>`:''}${!t.done?`<button type="button" class="fu" data-act="follow" data-id="${esc(t.it.id)}" ${t.kind==='line'?`data-i="${t.i}"`:''}>${ico('list-todo','ic xs')}ติดตาม</button>`:''}</div></div>
    ${t.due && !t.done ? `<button type="button" class="ics" data-act="ics" data-id="${esc(t.it.id)}" ${t.kind==='line'?`data-i="${t.i}"`:''} aria-label="เพิ่มลงปฏิทิน" title="เพิ่มลงปฏิทิน">${ico('calendar-plus')}</button>`:''}</div>`;
}
function miniCard(it){
  const s=src(it), img=thumbOf(it.imagePath)||ytThumb(it.url), pg=it.type==='note'&&progress(it);
  return `<button class="mini ${it.color?'nc-'+esc(it.color):''}" data-act="${it.type==='note'?'open':'openLink'}" data-id="${esc(it.id)}">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:`<span class="mi" style="background:${s.c}">${ico(s.i)}</span>`}<b>${esc(it.title||guessTitle(it.url))}</b><small>${pg?`เสร็จ ${pg.done}/${pg.all}`:esc(bName(it.boardId))}</small></button>`;
}
function vHome(){
  const L=live(), t=today(), soon=addDays(t,3);
  const pinned=L.filter(i=>i.pinned).sort(byTouched);
  const tasks=allTasks(false).filter(x=>x.due && x.due<=soon).sort((a,b)=>a.due.localeCompare(b.due));
  const un=L.filter(i=>!S.boards.has(i.boardId)).length;
  const recent=[...L].sort(byTouched).slice(0,6);
  const hr=new Date().getHours(), greet = hr<12?'สวัสดีตอนเช้า':hr<17?'สวัสดีตอนบ่าย':'สวัสดีตอนเย็น';
  const open=openTaskCount(), late=allTasks(false).filter(x=>x.due && x.due<t).length;
  const sub = open ? `งานค้าง ${open} งาน${late?` · เลยกำหนด ${late}`:''}` : new Date().toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'long'});
  return `<div class="hero"><b>${greet}</b><small>${sub}</small></div>${capture()}
    ${pinned.length?`<div class="sec"><h2>${ico('pin')}ปักหมุด</h2><button class="btn g" data-go="pinned">ดูทั้งหมด ${ico('chevron-right')}</button></div><div class="hrow">${pinned.slice(0,12).map(miniCard).join('')}</div>`:''}
    ${tasks.length?`<div class="sec"><h2>${ico('square-check')}งานวันนี้/ใกล้ครบ</h2><button class="btn g" data-go="tasks">งานทั้งหมด ${ico('chevron-right')}</button></div><div class="tlist">${tasks.slice(0,6).map(x=>taskRow(x)).join('')}</div>${tasks.length>6?`<p class="hint" style="margin-top:6px">และอีก ${tasks.length-6} งาน</p>`:''}`:''}
    ${(()=>{ const ms=meetings().slice(0,3); return ms.length?`<div class="sec"><h2>${ico('notebook-pen')}ประชุมล่าสุด</h2><button class="btn g" data-act="goMeet">ทั้งหมด ${ico('chevron-right')}</button></div><div class="mlist">${ms.map(meetRow).join('')}</div>`:''; })()}
    ${un?`<button class="unsorted" data-board="__none">${ico('inbox')}<span><b>ยังไม่จัดบอร์ด ${un} รายการ</b><small>แตะเพื่อจัดเข้าบอร์ด</small></span><em>จัดเลย ${ico('chevron-right','ic xs')}</em></button>`:''}
    <div class="sec"><h2>${ico('clock')}ล่าสุด</h2><button class="btn g" data-go="all">ดูทั้งหมด ${ico('chevron-right')}</button></div>
    ${itemGrid(recent)}
    <div class="sec"><h2>${ico('folder')}บอร์ด</h2><button class="btn g" data-go="boards">จัดการ ${ico('chevron-right')}</button></div>
    <div class="bchips">${boardsSorted().map(b=>`<button class="bchip" data-board="${esc(b.id)}">${bMark(b)}${esc(b.name)}<em>${L.filter(i=>i.boardId===b.id).length}</em></button>`).join('')}<button class="bchip add" data-act="newBoard">${ico('plus','ic xs')}บอร์ดใหม่</button></div>`;
}
function vList(){
  const v=S.view; let base, title, sub='', tools='';
  if (v.name==='archive'){ base=[...S.items.values()].filter(i=>i.status==='archived'); title='เก็บถาวร'; sub='รายการที่เก็บไว้แต่ไม่อยากเห็นบ่อย'; }
  else if (v.name==='trash'){ base=[...S.items.values()].filter(i=>i.status==='trashed'); title='ถังขยะ'; sub='กู้คืนได้ หรือลบถาวร'; if(base.length) tools=`<button class="btn g" data-act="emptyTrash">${ico('trash-2')}ล้างถังขยะ</button>`; }
  else if (v.name==='pinned'){ base=live().filter(i=>i.pinned); title='ปักหมุด'; sub='แตะปุ่มหมุดบนการ์ดเพื่อปัก หรือเลิกปัก'; }
  else if (v.board){ base=live().filter(i=> v.board==='__none' ? !S.boards.has(i.boardId) : i.boardId===v.board); title=v.board==='__none'?'ยังไม่จัดบอร์ด':bName(v.board);
    if (v.board==='__none') sub='กดปุ่มดินสอบนการ์ด แล้วเลือกบอร์ดที่เหมาะ';
    tools=`<button class="btn g" data-act="bulkPrev">${ico('image')}ดึงรูปตัวอย่าง</button>` + (v.board!=='__none'?`<button class="btn g" data-act="editBoard" data-id="${esc(v.board)}">${ico('pencil')}แก้ไขบอร์ด</button>`:''); }
  else { base=live(); title = S.q ? 'ผลการค้นหา' : (TYPES.find(t=>t.k===(v.type||'all'))?.n || 'ทั้งหมด'); }
  const t = TYPES.find(x=>x.k===(v.type||'all')) || TYPES[0];
  const list = base.filter(t.f).filter(matches).sort(v.name==='pinned'?byTouched:byNew);
  const bb = v.board && v.board!=='__none' ? S.boards.get(v.board) : null;
  let ban='';
  if (bb){ const cv = thumbOf(bb.cover) || (()=>{ const x=[...base].sort(byNew).find(i=>thumbOf(i.imagePath)); return x && thumbOf(x.imagePath); })();
    ban = cv ? `<div class="bban"><img src="${esc(cv)}" alt=""><span>${esc(bEmoji(bb))}</span></div>` : `<div class="bban noimg" style="background:${esc(bColor(bb))}"><span>${esc(bEmoji(bb))}</span></div>`; }
  return `${ban}<div class="head"><h1>${esc(title)}</h1>${tools}${sub?`<div class="sub">${esc(sub)}</div>`:''}</div>
    ${typeChips(base.filter(matches), !v.board && v.name==='list')}
    ${S.q?`<p class="hint" style="margin:-6px 0 14px">พบ ${list.length} รายการสำหรับ “${esc(S.q)}”</p>`:''}
    ${itemGrid(list, v.name==='trash'?'ไม่มีอะไรในถังขยะ':v.name==='archive'?'ยังไม่มีรายการที่เก็บถาวร':v.name==='pinned'?'ยังไม่ได้ปักหมุดอะไร':'')}`;
}
function vBoards(){
  return `<div class="head"><h1>บอร์ด</h1><button class="btn p" data-act="newBoard">${ico('plus')}บอร์ดใหม่</button></div>
    <div class="boards">${boardsSorted().map(boardCard).join('')}</div>
    <div class="sec"><h2>มุมมองอื่น</h2></div>
    <div class="chips" style="flex-wrap:wrap"><button class="chip" data-go="pinned">${ico('pin')}ปักหมุด</button><button class="chip" data-go="archive">${ico('archive')}เก็บถาวร</button><button class="chip" data-go="trash">${ico('trash-2')}ถังขยะ</button>${live().some(i=>!S.boards.has(i.boardId))?`<button class="chip" data-board="__none">ยังไม่จัดบอร์ด</button>`:''}<button class="chip" data-act="retitleAll">${ico('refresh-cw')}ดึงชื่อจริงให้รายการเดิม</button><button class="chip" data-act="bulkAll">${ico('image')}ดึงรูปตัวอย่างให้ทุกรายการ</button><button class="chip" data-act="shortcut">${ico('smartphone')}ตั้งค่า Shortcut iPhone</button><button class="chip" data-act="theme">${ico(themeIco())}ธีม: ${themeName()}</button><button class="chip" data-act="logout">${ico('log-out')}ออกจากระบบ</button></div>`;
}
/* ----- tasks: open list / kanban / calendar ----- */
function vTasks(){
  const tab = S.view.tab || 'open';
  const tabs = [['open','งานค้าง','list-todo'],['kanban','คานบัน','columns-3'],['cal','ปฏิทิน','calendar'],['meet','ประชุม','notebook-pen']];
  const head = `<div class="head"><h1>งาน</h1><button class="btn p" data-act="newTask">${ico('plus')}งานใหม่</button></div>
    <div class="seg">${tabs.map(([k,n,i])=>`<button class="${tab===k?'on':''}" data-tab="${k}">${ico(i)}${n}</button>`).join('')}</div>`;
  if (tab==='kanban') return head + vKanban();
  if (tab==='cal') return head + vCal();
  if (tab==='meet') return head + vMeetings();
  const t=today(), tm=addDays(t,1), wk=addDays(t,7);
  const tf=S.view.tf||'all', who=S.view.who||'';
  const owners=[...new Set(allTasks(true).map(x=>x.owner).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));
  let ts = (tf==='done' ? allTasks(true).filter(x=>x.done) : allTasks(false)).filter(x=>matches(x.it) || x.text.toLowerCase().includes(S.q.toLowerCase()));
  if (tf==='meet') ts=ts.filter(x=>x.meeting);
  if (tf==='late') ts=ts.filter(x=>x.due && x.due<t);
  if (tf==='wait') ts=ts.filter(x=>x.kind==='item' && x.it.task==='wait');
  if (who) ts=ts.filter(x=>x.owner===who);
  const TF=[['all','ทั้งหมด'],['meet','จากประชุม'],['late','เลยกำหนด'],['wait','รอ/ติดขัด'],['done','เสร็จแล้ว']];
  const filt = `<div class="tfil"><div class="chips">${TF.map(([k,n])=>`<button class="chip ${tf===k?'on':''}" data-tf="${k}">${n}</button>`).join('')}</div>${owners.length?`<label class="whosel">👤<select id="tWho" aria-label="ผู้รับผิดชอบ"><option value="">ทุกคน</option>${owners.map(o=>`<option ${o===who?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`:''}</div>`;
  if (tf==='done') return head + filt + (ts.length ? `<div class="tlist">${ts.sort((a,b)=>(b.it.updatedAt||'').localeCompare(a.it.updatedAt||'')).slice(0,100).map(x=>taskRow(x)).join('')}</div>` : `<p class="hint">ยังไม่มีงานที่เสร็จ</p>`);
  const groups = [
    ['เลยกำหนด', x=>x.due && x.due<t, 'late'],
    ['วันนี้', x=>x.due===t, 'now'],
    ['พรุ่งนี้', x=>x.due===tm, ''],
    ['7 วันข้างหน้า', x=>x.due>tm && x.due<=wk, ''],
    ['ภายหลัง', x=>x.due>wk, ''],
    ['ไม่มีกำหนด', x=>!x.due, ''],
  ];
  if (!ts.length) return head + filt + `<div class="empty-st">${ico('party-popper')}<h3>ไม่มีงานค้าง</h3><div>พิมพ์ ☐ ในโน้ต หรือกด "งานใหม่" เพื่อเพิ่มงาน</div></div>`;
  return head + filt + groups.map(([n,f,c])=>{ const g=ts.filter(f).sort((a,b)=>(a.due||'').localeCompare(b.due||'')); return g.length?`<div class="tgroup ${c}"><h3>${n} <em>${g.length}</em></h3><div class="tlist">${g.map(x=>taskRow(x)).join('')}</div></div>`:''; }).join('')
    + `<p class="hint" style="margin-top:18px">งานมาจาก 2 ที่: ช่องติ๊ก ☐ ในโน้ตทุกอัน และงานที่สร้างจากปุ่ม "งานใหม่" · ใส่วันด้วย @พรุ่งนี้ @ศุกร์ หรือ @25/12 · ใส่ผู้รับผิดชอบด้วย 👤ชื่อ</p>`;
}
function vKanban(){
  const its = live().filter(i=>i.task).filter(matches);
  const cols = ['todo','doing','wait','done'];
  return `<div class="kan">${cols.map((c,ci)=>{ const list=its.filter(i=>i.task===c).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')||byTouched(a,b));
    return `<section class="kcol st-${c}"><h3>${TASK_N[c]} <em>${list.length}</em></h3>
      ${list.map(it=>{ const pg=progress(it); return `<div class="kcard ${it.color?'nc-'+esc(it.color):''}"><button class="kt" data-act="open" data-id="${esc(it.id)}">${esc(it.title||'งาน')}</button>
        <div class="badges">${it.due?`<span class="due ${c==='done'?'':dueCls(it.due)}">${ico('calendar','ic xs')}${dueLabel(it.due)}</span>`:''}${pg?`<span class="bdg prog ${pg.done===pg.all?'full':''}">เสร็จ ${pg.done}/${pg.all}</span>`:''}${it.boardId?`<span class="bdg">${esc(bName(it.boardId))}</span>`:''}</div>
        <div class="kmv">${ci>0?`<button data-act="move" data-id="${esc(it.id)}" data-to="${cols[ci-1]}">${ico('chevron-left','ic xs')}${TASK_N[cols[ci-1]]}</button>`:'<span></span>'}${ci<cols.length-1?`<button data-act="move" data-id="${esc(it.id)}" data-to="${cols[ci+1]}">${TASK_N[cols[ci+1]]}${ico('chevron-right','ic xs')}</button>`:''}</div></div>`; }).join('') || `<div class="kempty">ว่าง</div>`}
      ${c==='todo'?`<button class="kadd" data-act="newTask">${ico('plus','ic xs')}งานใหม่</button>`:''}</section>`; }).join('')}</div>
    <p class="hint">คานบันแสดงโน้ตหรืองานที่ตั้งสถานะไว้ · ตั้งสถานะได้ในหน้าแก้ไขโน้ต</p>`;
}
function vCal(){
  const t=today(); if (!S.cal){ const d=parseISO(t); S.cal={y:d.getFullYear(), m:d.getMonth(), sel:t}; }
  const {y,m,sel}=S.cal; const first=new Date(y,m,1), days=new Date(y,m+1,0).getDate();
  const ts = allTasks(true).filter(x=>x.due);
  const byDay = {}; ts.forEach(x=>{ (byDay[x.due]=byDay[x.due]||[]).push(x); });
  let cells=''; for(let k=0;k<first.getDay();k++) cells+=`<span></span>`;
  for(let d=1; d<=days; d++){ const s=iso(new Date(y,m,d)), l=byDay[s]||[], open=l.filter(x=>!x.done).length;
    cells+=`<button class="cd ${s===t?'today':''} ${s===sel?'sel':''} ${l.length?'has':''}" data-day="${s}">${d}${l.length?`<i class="${open?(s<t?'late':''):'ok'}">${open||'✓'}</i>`:''}</button>`; }
  const list=(byDay[sel]||[]).sort((a,b)=>a.done-b.done);
  return `<div class="cal"><div class="calh"><button class="btn g" data-cal="-1" aria-label="เดือนก่อน">${ico('chevron-left')}</button><b>${first.toLocaleDateString('th-TH',{month:'long',year:'numeric'})}</b><button class="btn g" data-cal="1" aria-label="เดือนถัดไป">${ico('chevron-right')}</button><button class="btn s" data-cal="0">วันนี้</button></div>
    <div class="cgrid">${TH_D.map(d=>`<span class="dw">${d}</span>`).join('')}${cells}</div></div>
    <div class="sec"><h2>${esc(parseISO(sel).toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'long'}))}</h2></div>
    ${list.length?`<div class="tlist">${list.map(x=>taskRow(x)).join('')}</div>`:`<p class="hint">ไม่มีงานวันนี้</p>`}`;
}
function render(){
  renderSide();
  const el=$('#view');
  if (S.mode==='wait'){ el.innerHTML=`<div class="empty-st">${ico('loader')}<h3>กำลังโหลดข้อมูล…</h3></div>`; return; }
  if (S.mode==='slow' && !S.items.size){ el.innerHTML=`<div class="empty-st">${ico('wifi-off')}<h3>ยังเชื่อมต่อไม่ได้</h3><div>ตรวจสอบอินเทอร์เน็ต แล้วเปิดหน้านี้ใหม่</div></div>`; return; }
  const v=S.view;
  const ae=document.activeElement, keepFocus = /^qs(Text|Note)$/.test(ae?.id||'') ? ae.id : '';
  const caret = keepFocus ? ae.selectionStart : 0;
  if (S.q && (v.name==='home'||v.name==='boards')) S.view={name:'list',type:'all'};
  const n=S.view.name;
  el.innerHTML = n==='home' ? vHome() : n==='boards' ? vBoards() : n==='tasks' ? vTasks() : vList();
  if (keepFocus){ const t=$('#'+keepFocus); if(t){ t.focus(); try{ t.setSelectionRange(caret,caret); }catch(e){} } }
  autoGrow($('#qsText'));
  watchMore();
}
let moreObs;
function watchMore(){
  const s=$('#moreSentinel'); if(!s || !('IntersectionObserver' in window)) return;
  moreObs?.disconnect(); moreObs=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)){ moreObs.disconnect(); S.limit+=PAGE; render(); } }, {rootMargin:'600px'}); moreObs.observe(s);
}
function go(view){ S.view=view; S.limit=PAGE; render(); window.scrollTo({top:0}); }
function autoGrow(t){ if(!t) return; t.style.height='auto'; t.style.height=Math.min(t.scrollHeight+2, 220)+'px'; }

/* ---------- dialogs ---------- */
let pendingImg = null;
function openDlg(html, onOpen, cls){ $('#dlg').className='dlg'+(cls?' '+cls:''); $('#dlg').innerHTML=html; $('#ov').classList.add('open'); document.body.classList.add('noscroll'); onOpen && onOpen(); }
function closeDlg(){ const wasEd=!!ED; if (ED) { flushNote(); ED=null; } const was=$('#ov').classList.contains('open'); $('#ov').classList.remove('open'); $('#dlg').innerHTML=''; pendingImg=null; document.body.classList.remove('noscroll'); if (wasEd && was) render(); }
const imgPicker = (cur) => `<div class="field">รูปตัวอย่าง (ไม่บังคับ)<div class="imgpick"><span id="imgPrev">${cur?`<img src="${esc(cur)}" alt="">`:''}</span>
  <label class="btn s" style="cursor:pointer">${ico('image')}แนบรูป<input type="file" accept="image/*" id="imgFile" hidden></label>
  ${cur?`<button type="button" class="btn g" data-act="rmImg">เอารูปออก</button>`:''}</div><span class="hint">บนคอมวางรูปด้วย Ctrl+V ได้</span></div>`;
function setPending(file){
  pendingImg = file; const p=$('#imgPrev'); if(p) p.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="">`;
}
function dlgSave(text=''){
  const v=S.view, sel = v.board && v.board!=='__none' ? v.board : lastBoard();
  openDlg(`<h2>บันทึกใหม่</h2>
    <div class="quick"><button type="button" class="qk mt" data-act="meeting">${ico('notebook-pen')}จดประชุม</button><button type="button" class="qk tk" data-act="newTask">${ico('square-check')}งานใหม่</button><button type="button" class="qk" data-act="newNote">${ico('sticky-note')}โน้ตยาว</button></div>
    <form id="dlgSave" style="display:contents">
    <label class="field">ลิงก์หรือข้อความ<textarea id="dsText" placeholder="วางลิงก์ หรือพิมพ์โน้ตสั้นๆ…">${esc(text)}</textarea></label>
    <button type="button" class="btn s" data-act="pasteDs">${ico('clipboard')}วางจากคลิปบอร์ด</button>
    <label class="field">เกี่ยวกับอะไร (ไม่บังคับ)<input id="dsNote" placeholder="เช่น AI ทำสไลด์ / prompt เขียนรายงาน"></label>
    ${imgPicker('')}
    <label class="field">บอร์ด<select id="dsBoard">${boardOptions(sel)}</select></label>
    <div class="foot"><button type="button" class="btn g" data-act="close">ยกเลิก</button><button class="btn p" type="submit" id="dsSubmit">บันทึก</button></div></form>`);
}
function dlgEdit(id){
  const it=S.items.get(id); if(!it) return;
  if (it.type==='note') return dlgNote(id);
  openDlg(`<h2>แก้ไขรายการ</h2><form id="dlgEdit" data-id="${esc(id)}" style="display:contents">
    <label class="field">ชื่อ<input id="deTitle" value="${esc(it.title||'')}"></label>
    <label class="field">ลิงก์<input id="deUrl" type="url" value="${esc(it.url||'')}"></label>
    <label class="field">โน้ต<textarea id="deNote" placeholder="จดว่าลิงก์นี้เกี่ยวกับอะไร จะได้ค้นเจอ">${esc(it.note||'')}</textarea></label>
    ${imgPicker(thumbOf(it.imagePath))}
    ${!ytId(it.url) ? `<button type="button" class="btn s" data-act="fetchOne" data-id="${esc(id)}">${ico('download')}ดึงรูปจากลิงก์อัตโนมัติ</button>`:''}
    <label class="field">บอร์ด<select id="deBoard">${boardOptions(it.boardId)}</select></label>
    <label class="chk"><input type="checkbox" id="dePin" ${it.pinned?'checked':''}> ปักหมุดไว้ที่หน้าแรก</label>
    <div class="foot"><button type="button" class="btn g" data-act="close">ยกเลิก</button><button class="btn p" type="submit" id="deSubmit">บันทึก</button></div></form>`);
}
function dlgBoard(id){
  pendingCover=null;
  const b = id ? S.boards.get(id) : null, col = b ? bColor(b) : COLORS[S.boards.size % COLORS.length];
  openDlg(`<h2>${b?'แก้ไขบอร์ด':'บอร์ดใหม่'}</h2><form id="dlgBoard" data-id="${esc(id||'')}" style="display:contents">
    <label class="field">ชื่อบอร์ด<input id="dbName" value="${esc(b?.name||'')}" placeholder="เช่น งานฮัจญ์ปีหน้า" required></label>
    <div class="field">อีโมจิ<div class="emrow"><input id="dbEmoji" value="${esc(b?bEmoji(b):'📁')}" maxlength="8" aria-label="อีโมจิประจำบอร์ด"><span class="hint">แตะเลือก หรือพิมพ์อีโมจิเอง</span></div>
      <div class="emgrid" id="dbEmGrid">${EMOJIS.map(x=>`<button type="button" data-em="${x}" class="${(b?bEmoji(b):'📁')===x?'on':''}">${x}</button>`).join('')}</div></div>
    <div class="field">รูปปกบอร์ด<div class="cvp"><div class="pv" id="dbCvPv">${b&&thumbOf(b.cover)?`<img src="${esc(thumbOf(b.cover))}" alt="">`:'ใช้รูปจากรายการล่าสุด'}</div>
      <label class="btn s">${ico('image-plus')}เลือกรูป<input type="file" accept="image/*" id="dbCover" hidden></label>
      <button type="button" class="btn g" data-act="cvAuto">อัตโนมัติ</button></div></div>
    <div class="field">สีแถบบอร์ด<div class="swatches" id="dbCol">${COLORS.map(c=>`<button type="button" style="background:${c}" data-col="${c}" class="${c===col?'on':''}" aria-label="สี ${c}"></button>`).join('')}</div></div>
    <div class="foot">${b?`<button type="button" class="btn g" style="margin-inline-end:auto;color:var(--dan)" data-act="delBoard" data-id="${esc(id)}">${ico('trash-2')}ลบบอร์ด</button>`:''}<button type="button" class="btn g" data-act="close">ยกเลิก</button><button class="btn p" type="submit">${b?'บันทึก':'สร้างบอร์ด'}</button></div></form>`, ()=>{ if(!b) $('#dbName').focus(); });
}
function dlgConfirm(title, body, label, fn){
  openDlg(`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="foot"><button type="button" class="btn g" data-act="close">ยกเลิก</button><button type="button" class="btn d" id="cfOk">${esc(label)}</button></div>`, ()=>{ $('#cfOk').onclick=()=>{ closeDlg(); fn(); }; });
}
function dlgPlay(id){
  const it=S.items.get(id); const e=embedOf(safeUrl(it?.url), it?.embedUrl); if(!e) return;
  const url = safeUrl(it.url);
  openDlg(`<h2>${esc(it.title||'วิดีโอ')}</h2>
    <div class="vwrap" style="aspect-ratio:${e.ratio};max-height:70vh;margin:0 auto"><iframe src="${esc(e.src)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    ${e.kind==='Facebook'?`<p class="hint">ถ้าคลิป Facebook ไม่ขึ้น แปลว่าเจ้าของไม่เปิดให้ฝังนอก Facebook กดปุ่มด้านล่างเพื่อเปิดใน Facebook</p>`:''}
    <div class="foot"><a class="btn s" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ico('external-link')}เปิดใน ${esc(e.kind)}</a><button type="button" class="btn g" data-act="close">ปิด</button></div>`, null, 'wide');
}
function dlgZoom(id){
  const it=S.items.get(id); const img = it && thumbOf(it.imagePath); if(!img) return;
  openDlg(`<img src="${esc(img)}" alt="" style="width:100%;border-radius:12px"><div class="foot">${safeUrl(it.url)?`<a class="btn s" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${ico('external-link')}เปิดลิงก์</a>`:''}<button type="button" class="btn g" data-act="close">ปิด</button></div>`, null, 'wide');
}

/* ---------- note editor (meetings, tasks, notes) ---------- */
let ED = null; // {id, created, timer, pop}
function meetingTemplate(){
  const d=new Date();
  return `📅 ${d.toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · ${pad(d.getHours())}:${pad(d.getMinutes())}\n👥 ผู้เข้าร่วม: \n\n## วาระ\n• \n\n## บันทึก / อภิปราย\n• \n\n## ข้อเสนอแนะ\n• \n\n## มติที่ประชุม\n• \n\n## งานที่ต้องทำ (☐ งาน 👤ผู้รับผิดชอบ @วันส่ง)\n☐ `;
}
function ensureBoard(name, color){
  let b=[...S.boards.values()].find(x=>x.name===name);
  if (!b){ b={id:uid('b'), name, color, emoji: name==='ประชุม'?'📝':'', order:S.boards.size+1}; save('boards', b, true); }
  return b.id;
}
function dlgNote(id, preset){
  const it = id ? S.items.get(id) : null;
  const {focus, ...pre} = preset||{};
  const d = it || {id:uid('n'), type:'note', url:'', title:'', note:'', tags:[], boardId:lastBoard(), status:'active', source:APP, imagePath:'', pinned:false, task:'', due:'', ...pre};
  ED = {id:d.id, created:!!it, timer:null, base:d};
  const ncRow = `<div class="ncol" id="nCol" role="group" aria-label="สีพื้นโน้ต">${NOTE_COLORS.map(([k,n])=>`<button type="button" class="${k?'nc-'+k:''} ${(d.color||'')===k?'on':''}" data-nc="${k}" aria-label="${n}" title="${n}">${k?'':ico('x','ic xs')}</button>`).join('')}</div>`;
  const backs = it ? live().filter(x=>x.id!==it.id && it.title && (x.note||'').includes('[['+it.title+']]')) : [];
  openDlg(`<div class="ned">
    <div class="nedtop"><button type="button" class="btn g" data-act="close">${ico('chevron-left')}เสร็จ</button><span class="saved" id="nSaved">${it?'บันทึกแล้ว':''}</span>
      <button type="button" class="ib ${d.pinned?'on':''}" id="nPin" data-act="nPin" aria-label="ปักหมุด" title="ปักหมุด">${ico('pin')}</button>
      ${it?`<button type="button" class="ib" data-act="nTrash" aria-label="ย้ายไปถังขยะ" title="ย้ายไปถังขยะ">${ico('trash-2')}</button>`:''}</div>
    <input id="nTitle" class="ntitle" placeholder="หัวข้อ" value="${esc(d.title)}" autocomplete="off">
    <div class="nmeta">
      <label><span class="sr">บอร์ด</span><select id="nBoard">${boardOptions(d.boardId)}</select></label>
      <label><span class="sr">สถานะ</span><select id="nTask"><option value="">ไม่ใช่งาน</option>${Object.entries(TASK_N).map(([k,n])=>`<option value="${k}" ${d.task===k?'selected':''}>${n}</option>`).join('')}</select></label>
      <label class="nwho ${d.task?'':'hide'}"><span class="sr">ผู้รับผิดชอบ</span>👤<input id="nWho" value="${esc(d.owner||'')}" placeholder="ผู้รับผิดชอบ" autocomplete="off"></label>
      <label class="ndue"><span class="sr">ครบกำหนด</span>${ico('calendar','ic xs')}<input type="date" id="nDue" value="${esc(d.due||'')}"></label>
      ${ncRow}
      <button type="button" class="ib ${d.due?'':'hide'}" id="nIcs" data-act="ics" data-id="${esc(d.id)}" aria-label="เพิ่มลงปฏิทิน iPhone" title="เพิ่มลงปฏิทิน">${ico('calendar-plus')}</button>
    </div>
    <div class="ntool">
      <button type="button" data-ins="☐ ">${ico('square-check','ic xs')}ช่องติ๊ก</button>
      <button type="button" data-ins="• ">${ico('list','ic xs')}รายการ</button>
      <button type="button" data-ins="@">${ico('calendar','ic xs')}@วันที่</button>
      <button type="button" data-ins="👤">👤 ผู้รับผิดชอบ</button>
      <button type="button" data-ins="[[">${ico('link-2','ic xs')}โยงโน้ต</button>
      <button type="button" data-ins="/">/ แทรก</button>
    </div>
    <div class="pop" id="nPop" hidden></div>
    <textarea id="nBody" class="nbody-in" placeholder="พิมพ์ได้เลย… พิมพ์ / เพื่อแทรก · ☐ ช่องติ๊ก · @พรุ่งนี้ ใส่วัน · [[ โยงโน้ตอื่น">${esc(d.note)}</textarea>
    ${(()=>{ const tr = it ? live().filter(x=>x.src===it.id && x.task) : []; return tr.length ? `<div class="backs"><b>${ico('list-todo','ic xs')}งานที่ติดตามจากการประชุมนี้</b>${tr.map(x=>`<button type="button" class="wl" data-act="follow" data-id="${esc(x.id)}">${esc(x.title)} · ${TASK_N[x.task]||''}${x.owner?' · 👤'+esc(x.owner):''}</button>`).join('')}</div>` : ''; })()}
    ${backs.length?`<div class="backs"><b>${ico('link-2','ic xs')}โน้ตที่โยงมาหาอันนี้</b>${backs.map(b=>`<button type="button" class="wl" data-act="open" data-id="${esc(b.id)}">${esc(b.title)}</button>`).join('')}</div>`:''}
  </div>`, ()=>{ const t=$('#nBody'); autoGrow2(t); if(focus==='title'){ const ti=$('#nTitle'); ti.focus(); ti.setSelectionRange(ti.value.length, ti.value.length); } else if(!it){ t.focus(); t.setSelectionRange(t.value.length,t.value.length); } }, 'full'+(d.color?' nc-'+d.color:''));
}
function autoGrow2(t){ if(!t) return; t.style.height='auto'; t.style.height=Math.max(t.scrollHeight+4, 240)+'px'; }
function noteState(){
  const b = ED.base, cur = S.items.get(ED.id) || b;
  const body = normalizeText($('#nBody').value);
  const title = $('#nTitle').value.trim() || (body.split('\n').find(l=>l.trim())||'').replace(/^[☐☑•#\s]+/,'').slice(0,80);
  return {...cur, title, note: body, boardId:$('#nBoard').value, task:$('#nTask').value, due:$('#nDue').value, pinned:$('#nPin').classList.contains('on'), owner:$('#nWho').value.trim(), color:$('#nCol .on')?.dataset.nc||''};
}
function noteEmpty(n){ return !n.title && !n.note.replace(/[☐☑•\s]/g,'').trim(); }
function queueNote(){ if(!ED) return; clearTimeout(ED.timer); $('#nSaved').textContent='กำลังพิมพ์…'; ED.timer=setTimeout(flushNote, 700); }
async function flushNote(){
  if (!ED) return; clearTimeout(ED.timer);
  const n = noteState(); const old = S.items.get(ED.id);
  if (!ED.created && noteEmpty(n)) { $('#nSaved') && ($('#nSaved').textContent=''); return; }
  if (old && ['title','note','boardId','task','due','pinned','color','owner'].every(k=>(old[k]||'')===(n[k]||''))) { $('#nSaved') && ($('#nSaved').textContent='บันทึกแล้ว'); return; }
  if (!ED.created){ ED.created=true; n.createdAt=new Date().toISOString(); rememberBoard(n.boardId); }
  const el=$('#nSaved'); const ok = await save('items', n, true); if (old && old.task!==n.task) syncSrcLine(n);
  if (el) el.textContent = ok ? 'บันทึกแล้ว ✓' : 'เก็บในเครื่องแล้ว จะซิงก์เมื่อออนไลน์';
  if (!$('#ov').classList.contains('open')) render();
}
/* insert text at caret in the note body */
function insertAt(t, text, from, to){
  const s = from ?? t.selectionStart, e = to ?? t.selectionEnd;
  t.value = t.value.slice(0,s) + text + t.value.slice(e);
  const p = s + text.length; t.focus(); t.setSelectionRange(p,p); autoGrow2(t); queueNote();
}
const SLASH = [
  ['☐ ช่องติ๊ก (งาน)', '☐ ', 'square-check'],
  ['• รายการ', '• ', 'list'],
  ['หัวข้อ', '## ', 'heading'],
  ['เส้นคั่น', '──────────\n', 'minus'],
  ['วันที่วันนี้', ()=>new Date().toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'}), 'calendar'],
  ['เวลาตอนนี้', ()=>{ const d=new Date(); return pad(d.getHours())+':'+pad(d.getMinutes()); }, 'clock'],
  ['ใส่วันครบกำหนด @', '@', 'calendar-plus'],
  ['ผู้รับผิดชอบ 👤', '👤', 'smile'],
  ['โยงไปโน้ตอื่น [[ ]]', '[[', 'link-2'],
  ['เทมเพลตประชุม', ()=>meetingTemplate(), 'notebook-pen'],
];
const DATE_OPTS = () => { const t=today(); const out=[['วันนี้',t],['พรุ่งนี้',addDays(t,1)],['มะรืน',addDays(t,2)]];
  for (let k=3;k<8;k++){ const s=addDays(t,k); out.push([`${['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัส','ศุกร์','เสาร์'][parseISO(s).getDay()]} ${thShort(s)}`, s]); } return out; };
function showPop(kind, start, q){
  const pop=$('#nPop'); if(!pop) return; ED.pop={kind, start}; let html='';
  if (kind==='slash'){ const l=SLASH.filter(x=>!q || x[0].toLowerCase().includes(q.toLowerCase())); if(!l.length) return hidePop();
    html=l.map((x)=>`<button type="button" data-pick="slash" data-k="${SLASH.indexOf(x)}">${ico(x[2],'ic xs')}${esc(x[0])}</button>`).join(''); }
  else if (kind==='date'){ html=DATE_OPTS().map(([n,s])=>`<button type="button" data-pick="date" data-v="${s}">${ico('calendar','ic xs')}${esc(n)}</button>`).join('') + `<label class="pdate">เลือกวัน<input type="date" id="popDate"></label>`; }
  else if (kind==='link'){ const qq=(q||'').toLowerCase(); const l=live().filter(i=>i.id!==ED.id && i.title && (!qq || i.title.toLowerCase().includes(qq))).sort(byTouched).slice(0,8);
    html = l.length ? l.map(i=>`<button type="button" data-pick="link" data-v="${esc(i.title)}">${ico(src(i).i,'ic xs')}${esc(i.title)}</button>`).join('') : `<span class="hint">ไม่พบโน้ตชื่อนี้ พิมพ์ต่อแล้วปิดด้วย ]]</span>`; }
  pop.innerHTML = `<div class="ph">${kind==='slash'?'แทรก':kind==='date'?'ครบกำหนดวันไหน':'โยงไปที่'}<button type="button" data-pick="x" aria-label="ปิด">${ico('x','ic xs')}</button></div><div class="pl">${html}</div>`; pop.hidden=false;
}
function hidePop(){ const p=$('#nPop'); if(p) p.hidden=true; if(ED) ED.pop=null; }
function checkPop(t){
  const c=t.selectionStart, before=t.value.slice(0,c);
  let m;
  if ((m=/(^|\s)\/([^\s/]{0,12})$/.exec(before))) return showPop('slash', c-m[2].length-1, m[2]);
  if ((m=/\[\[([^\]\n]{0,40})$/.exec(before))) return showPop('link', c-m[1].length-2, m[1]);
  if ((m=/(^|\s)@$/.exec(before))) return showPop('date', c-1, '');
  hidePop();
}
function pick(kind, v, k){
  const t=$('#nBody'); const p=ED?.pop; const end=t.selectionStart;
  if (kind==='x'){ hidePop(); t.focus(); return; }
  if (kind==='slash'){ const x=SLASH[+k]; let ins = typeof x[1]==='function' ? x[1]() : x[1];
    let s=p?p.start:end; const lineStart = t.value.lastIndexOf('\n', s-1)+1; const lead=t.value.slice(lineStart,s);
    const block = /^(☐ |• |## |─)/.test(ins) || ins.length>20;
    if (block && /^\s*([☐☑•] ?)?\s*$/.test(lead)) s=lineStart;          // replace an empty "☐ " / "• " line
    else if (block && lead.trim()) ins='\n'+ins;
    hidePop(); insertAt(t, ins, s, end); if (ins==='@') showPop('date', t.selectionStart-1); if (ins==='[[') showPop('link', t.selectionStart-2, ''); return; }
  if (kind==='date'){ const s=p?p.start:end; hidePop(); insertAt(t, shortTok(v)+' ', s, end); return; }
  if (kind==='link'){ const s=p?p.start:end; hidePop(); let e=end; if (t.value.slice(e,e+2)===']]') e+=2; insertAt(t, `[[${v}]] `, s, e); return; }
}
function onNoteKey(e){
  const t=e.target; if (t.id!=='nBody') return;
  if (e.key==='Escape' && ED?.pop){ e.preventDefault(); e.stopPropagation(); hidePop(); return; }
  if (e.key!=='Enter' || e.shiftKey || e.isComposing) return;
  if (ED?.pop){ const first=$('#nPop .pl button'); if(first){ e.preventDefault(); first.click(); return; } }
  const c=t.selectionStart, ls=t.value.lastIndexOf('\n', c-1)+1, line=t.value.slice(ls, c);
  const m=/^(\s*)(☐ |☑ |• )(.*)$/.exec(line); if(!m) return;
  e.preventDefault();
  if (!m[3].trim()){ insertAt(t, '', ls, c); return; }
  insertAt(t, '\n'+m[1]+(m[2]==='☑ '?'☐ ':m[2]));
}

/* ---------- calendar file (.ics) ---------- */
function icsFor(id, i){
  const it=S.items.get(id); if(!it) return;
  let title=it.title||'งาน', due=it.due;
  if (i!=null && i!==''){ const ln=(it.note||'').split('\n')[+i]||''; const m=CB_RE.exec(ln); if(m){ title=m[3].replace(TOK_RE,'').trim()||title; due=dueInText(m[3]); } }
  if (!due){ toast('งานนี้ยังไม่มีวันครบกำหนด'); return; }
  const e = s => String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/([,;])/g,'\\$1');
  const d=due.replace(/-/g,''), d2=addDays(due,1).replace(/-/g,''), now=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const ics = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//KeepMe//TH','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${id}-${i??'x'}@keepme`,`DTSTAMP:${now}`,`DTSTART;VALUE=DATE:${d}`,`DTEND;VALUE=DATE:${d2}`,`SUMMARY:${e(title)}`,`DESCRIPTION:${e('จาก KeepMe: '+(it.title||''))}`,'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${e(title)}`,'TRIGGER;RELATED=START:PT8H','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  const a=document.createElement('a');
  if (ios){ a.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(ics); a.target='_blank'; a.rel='noopener'; }
  else { a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'})); a.download=(title.slice(0,40)||'task')+'.ics'; }
  document.body.appendChild(a); a.click(); a.remove();
  toast('เปิดไฟล์ปฏิทินแล้ว กด "เพิ่ม" เพื่อให้ปฏิทินเตือน 8 โมงเช้าวันนั้น');
}

const RPC_URL = (CFG.SUPABASE_URL||'') + '/rest/v1/rpc/save_link';
function dlgShortcut(){
  const row=(label,val,id)=>`<div class="field">${label}<div style="display:flex;gap:8px;align-items:center"><code ${id?`id="${id}"`:''} style="flex:1;background:var(--sf2);padding:10px 12px;border-radius:10px;font-size:13px;overflow-wrap:anywhere">${esc(val)}</code><button type="button" class="btn s" data-act="copyVal" ${id?'':`data-v="${esc(val)}"`}>${ico('copy')}</button></div></div>`;
  openDlg(`<h2>Shortcut "เก็บลง KeepMe"</h2>
    <p>ใช้ค่าด้านล่างตอนสร้าง Shortcut บน iPhone รหัส Shortcut เป็นของคุณคนเดียว อย่าส่งให้คนอื่น</p>
    ${row('ที่อยู่ (URL)', RPC_URL)}
    ${row('apikey', CFG.SUPABASE_ANON_KEY||'')}
    <div class="field">รหัส Shortcut (token)<div style="display:flex;gap:8px;align-items:center"><code id="scToken" style="flex:1;background:var(--sf2);padding:10px 12px;border-radius:10px;font-size:13px;overflow-wrap:anywhere">ยังไม่ได้สร้าง</code><button type="button" class="btn s" data-act="copyVal">${ico('copy')}</button></div>
    <button type="button" class="btn p" data-act="genToken" style="margin-top:6px">${ico('key')}สร้างรหัสใหม่</button>
    <span class="hint">กดสร้างใหม่เมื่อไหร่ รหัสเก่าจะใช้ไม่ได้ทันที</span></div>
    <div class="foot"><button type="button" class="btn g" data-act="close">ปิด</button></div>`, null, 'wide');
}
async function genToken(){
  const { data, error } = await sb.rpc('create_shortcut_token');
  if (error){ toast('สร้างรหัสไม่สำเร็จ'); return; }
  $('#scToken').textContent = data; toast('สร้างรหัสแล้ว กดปุ่มคัดลอกได้เลย');
}

/* ---------- actions ---------- */
async function parseAndSave(text, boardId, extra='', imgFile=null){
  text = text.trim(); extra = (extra||'').trim(); if(!text && !imgFile) return 0;
  rememberBoard(boardId);
  const urls = [...new Set(text.match(/https?:\/\/[^\s<>"]+/g) || [])];
  const rest = text.replace(/https?:\/\/[^\s<>"]+/g,'').trim();
  const now = new Date().toISOString();
  const made = [];
  if (urls.length){
    urls.forEach(u=> made.push({id:uid('i'), boardId, type:'link', url:u.replace(/[.,)]+$/,''), title: extra ? extra.split('\n')[0].slice(0,80) : guessTitle(u), note: [extra.length>80?extra:'', urls.length===1?rest:''].filter(Boolean).join('\n'), tags:[], createdAt:now, status:'active', source:APP, imagePath:''}));
  } else {
    const t = normalizeText(text || extra || 'รูปภาพ'); const lines = t.split('\n');
    const first = lines[0].replace(/^[☐☑•\s]+/,'');
    const single = lines.length===1;
    made.push({id:uid('n'), boardId, type:'note', url:'', title:first.slice(0,80), note: single ? (first.length>80||/^[☐☑]/.test(lines[0]) ? t : '') : (lines[0].length>80||/^[☐☑]/.test(lines[0]) ? t : lines.slice(1).join('\n').trim()), tags:[], createdAt:now, status:'active', source:APP, imagePath:''});
  }
  if (imgFile){ try { made[0].imagePath = await uploadImage(imgFile, made[0].id); } catch(e){ toast('อัปโหลดรูปไม่สำเร็จ แต่บันทึกลิงก์ไว้แล้ว'); } }
  for (const m of made) await save('items', m);
  made.filter(m=>!m.imagePath || isGenericTitle(m)).forEach(m=>fetchPreview(m).then(ok=>{ ok&&render(); if (made.length===1 && isGenericTitle(S.items.get(m.id))) askTitle(m.id); }));
  return made.length;
}
function setStatus(id, status, msg){
  const it=S.items.get(id); if(!it) return; const prev=it.status||'active';
  save('items', {...it, status}); toast(msg, ()=>save('items', {...S.items.get(id), status:prev}));
}
async function pasteInto(sel){
  try { const t = await navigator.clipboard.readText(); if (t){ const el=$(sel); el.value = (el.value?el.value+'\n':'') + t; el.dispatchEvent(new Event('input',{bubbles:true})); } else toast('คลิปบอร์ดว่าง'); }
  catch(e){ toast('อ่านคลิปบอร์ดไม่ได้ ลองกดค้างที่ช่องแล้วเลือก "วาง"'); }
}
function startMeeting(){
  const bid = ensureBoard('ประชุม', '#8A5A9E');
  const d=new Date();
  closeDlg(); dlgNote(null, {title:`ประชุม ${d.getDate()} ${TH_M[d.getMonth()]} `, note:meetingTemplate(), boardId:bid, focus:'title'});
}
function newTask(){ closeDlg(); dlgNote(null, {task:'todo', note:'☐ ', boardId: S.view.board && S.view.board!=='__none' ? S.view.board : lastBoard(), focus:'title'}); }
function openTitle(t){ const it=live().find(i=>i.title===t) || [...S.items.values()].find(i=>i.title===t); if(!it){ toast(`ยังไม่มีโน้ตชื่อ “${t}”`); return; } closeDlg(); it.type==='note' ? dlgNote(it.id) : (safeUrl(it.url) ? window.open(it.url,'_blank','noopener') : dlgEdit(it.id)); }

document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-type],[data-board],[data-chip],[data-act],[data-col],[data-tab],[data-cal],[data-day],[data-ins],[data-pick]'); if(!t) return;
  if (t.dataset.pick){ e.preventDefault(); pick(t.dataset.pick, t.dataset.v, t.dataset.k); return; }
  if (t.dataset.ins){ const b=$('#nBody'); const ins=t.dataset.ins; const c=b.selectionStart, ls=b.value.lastIndexOf('\n',c-1)+1; const pre=(ins==='☐ '||ins==='• ') && b.value.slice(ls,c).trim() ? '\n' : (ins==='/'||ins==='@') && c>0 && !/\s/.test(b.value[c-1]) ? ' ' : ''; insertAt(b, pre+ins); checkPop(b); return; }
  if (t.dataset.col){ $$('#dbCol button').forEach(b=>b.classList.toggle('on', b===t)); return; }
  if (t.dataset.tab){ S.view={...S.view, tab:t.dataset.tab}; render(); return; }
  if (t.dataset.cal){ const k=+t.dataset.cal; if(!k){ S.cal=null; } else { const d=new Date(S.cal.y, S.cal.m+k, 1); S.cal={...S.cal, y:d.getFullYear(), m:d.getMonth()}; } render(); return; }
  if (t.dataset.day){ S.cal.sel=t.dataset.day; render(); return; }
  if (t.dataset.go){ const g=t.dataset.go; closeDlg(); if(g==='all') go({name:'list',type:'all'}); else go({name:g}); return; }
  if (t.dataset.type){ go({name:'list', type:t.dataset.type}); return; }
  if (t.dataset.board){ go({name:'list', board:t.dataset.board, type:'all'}); return; }
  if (t.dataset.chip){ S.view={...S.view, type:t.dataset.chip, name: S.view.name==='home'?'list':S.view.name}; S.limit=PAGE; render(); return; }
  const a=t.dataset.act, id=t.dataset.id, it=id&&S.items.get(id);
  if (a==='close') closeDlg();
  else if (a==='save') dlgSave();
  else if (a==='meeting') startMeeting();
  else if (a==='newTask') newTask();
  else if (a==='newNote'){ closeDlg(); dlgNote(null, {}); }
  else if (a==='open'){ closeDlg(); it && (it.type==='note' ? dlgNote(id) : dlgEdit(id)); }
  else if (a==='openLink'){ if(it){ safeUrl(it.url) ? window.open(it.url,'_blank','noopener') : dlgEdit(id); } }
  else if (a==='openTitle') openTitle(t.dataset.t);
  else if (a==='tick'){ e.preventDefault(); toggleLine(id, +t.dataset.i); }
  else if (a==='tickItem' && it){ const n={...it, task: it.task==='done'?'todo':'done'}; save('items', n); syncSrcLine(n); }
  else if (a==='move' && it){ const n={...it, task:t.dataset.to}; save('items', n); syncSrcLine(n); }
  else if (a==='follow'){ if (t.dataset.i!=null && t.dataset.i!=='') promote(id, +t.dataset.i); else dlgFollow(id); }
  else if (a==='pin' && it){ save('items', {...it, pinned:!it.pinned}); toast(it.pinned?'เลิกปักหมุดแล้ว':'ปักหมุดแล้ว — อยู่บนหน้าแรก'); }
  else if (a==='nPin'){ t.classList.toggle('on'); queueNote(); }
  else if (a==='nTrash'){ const nid=ED?.id; flushNote(); ED=null; closeDlg(); nid && setStatus(nid,'trashed','ย้ายไปถังขยะแล้ว'); }
  else if (a==='ics'){ if (ED && ED.id===id) flushNote(); icsFor(id, t.dataset.i); }
  else if (a==='newBoard') dlgBoard();
  else if (a==='editBoard') dlgBoard(id);
  else if (a==='edit') dlgEdit(id);
  else if (a==='play') dlgPlay(id);
  else if (a==='zoom') dlgZoom(id);
  else if (a==='pasteQs') pasteInto('#qsText');
  else if (a==='pasteDs') pasteInto('#dsText');
  else if (a==='rmImg'){ pendingImg='remove'; $('#imgPrev').innerHTML=''; t.remove(); }
  else if (a==='theme'){ const order=['auto','light','dark']; setTheme(order[(order.indexOf(getTheme())+1)%3]); render(); toast('ธีม: '+themeName()); }
  else if (a==='logout'){ try{ localStorage.removeItem(CACHE_KEY); }catch(e){} sb.auth.signOut(); }
  else if (a==='shortcut') dlgShortcut();
  else if (a==='bulkAll') bulkPreview(live());
  else if (a==='retitleAll') retitleAll();
  else if (a==='capImgX') setCapImg(null);
  else if (a==='nbSkip') hideNameBar();
  else if (a==='bulkPrev'){ const v=S.view; bulkPreview(live().filter(i=> v.board==='__none' ? !S.boards.has(i.boardId) : i.boardId===v.board)); }
  else if (a==='fetchOne'){ const x=S.items.get(id); if(x){ noPreview.delete(x.id); toast('กำลังดึงรูป…'); fetchPreview(x).then(ok=>{ closeDlg(); render(); toast(ok?'ได้รูปตัวอย่างแล้ว':'ลิงก์นี้ไม่มีรูปตัวอย่างให้ดึง ลองแนบรูปเองแทน'); }); } }
  else if (a==='genToken') genToken();
  else if (a==='copyVal'){ const v=t.dataset.v||$('#scToken')?.textContent||''; navigator.clipboard?.writeText(v).then(()=>toast('คัดลอกแล้ว'),()=>toast('คัดลอกไม่ได้')); }
  else if (a==='more'){ S.limit+=PAGE; render(); }
  else if (a==='clearQ'){ S.q=''; $('#q').value=''; $('#searchBox').classList.remove('has'); render(); }
  else if (a==='copy' && it){ navigator.clipboard?.writeText(it.url).then(()=>toast('คัดลอกลิงก์แล้ว'), ()=>toast('คัดลอกไม่ได้ในเบราว์เซอร์นี้')); }
  else if (a==='archive') setStatus(id,'archived','ย้ายไปเก็บถาวรแล้ว');
  else if (a==='trash') setStatus(id,'trashed','ย้ายไปถังขยะแล้ว');
  else if (a==='restore') setStatus(id,'active','กู้คืนแล้ว');
  else if (a==='purge') dlgConfirm('ลบถาวร?','รายการนี้จะหายไปและกู้คืนไม่ได้','ลบถาวร',()=>{ remove('items',id); toast('ลบถาวรแล้ว'); });
  else if (a==='emptyTrash'){ const ids=[...S.items.values()].filter(i=>i.status==='trashed').map(i=>i.id); dlgConfirm('ล้างถังขยะ?',`ลบ ${ids.length} รายการแบบถาวร กู้คืนไม่ได้`,'ล้างถังขยะ',()=>{ ids.forEach(i=>remove('items',i)); toast('ล้างถังขยะแล้ว'); }); }
  else if (a==='delBoard'){ const b=S.boards.get(id), n=live().filter(i=>i.boardId===id).length; dlgConfirm(`ลบบอร์ด “${b?.name}”?`, n?`${n} รายการในบอร์ดนี้จะย้ายไปที่ “ยังไม่จัดบอร์ด” ไม่มีรายการไหนหาย`:'บอร์ดนี้ว่างอยู่', 'ลบบอร์ด', ()=>{ [...S.items.values()].filter(i=>i.boardId===id).forEach(i=>save('items',{...i,boardId:''})); remove('boards',id); go({name:'home'}); toast('ลบบอร์ดแล้ว'); }); }
});
document.addEventListener('change', e => {
  if (e.target.id==='imgFile' && e.target.files[0]) setPending(e.target.files[0]);
  if (e.target.id==='popDate' && e.target.value) pick('date', e.target.value);
  if (e.target.id==='nTask') $('.nwho')?.classList.toggle('hide', !e.target.value);
  if (/^n(Board|Task|Due)$/.test(e.target.id)){ if(e.target.id==='nDue') $('#nIcs')?.classList.toggle('hide', !e.target.value); if(e.target.id==='nTask' && e.target.value && !$('#nBody').value.trim()) {} queueNote(); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f=e.target;
  if (f.id==='loginForm') return;
  if (f.id==='qsForm'){ const n=await parseAndSave($('#qsText').value, $('#qsBoard').value, $('#qsNote').value, S.capImg||null); if(n){ setCapImg(null); S.draft=''; S.draftNote=''; const a=$('#qsText'), b=$('#qsNote'); if(a){ a.value=''; a.blur(); autoGrow(a); } if(b) b.value=''; $('#capx')?.classList.remove('on'); toast(`บันทึก ${n} รายการแล้ว`); } }
  else if (f.id==='dlgSave'){ const btn=$('#dsSubmit'); btn.disabled=true; btn.textContent='กำลังบันทึก…'; const n=await parseAndSave($('#dsText').value, $('#dsBoard').value, $('#dsNote').value, pendingImg instanceof File ? pendingImg : null); if(n){ closeDlg(); toast(`บันทึก ${n} รายการแล้ว`); } else { btn.disabled=false; btn.textContent='บันทึก'; } }
  else if (f.id==='dlgEdit'){ const it=S.items.get(f.dataset.id); if(!it) return; const btn=$('#deSubmit'); btn.disabled=true; btn.textContent='กำลังบันทึก…';
    const url=$('#deUrl')?.value.trim(); const next={...it, title:$('#deTitle').value.trim()||it.title, url: url??it.url, note:$('#deNote').value.trim(), boardId:$('#deBoard').value, pinned:$('#dePin').checked};
    if (pendingImg instanceof File){ try { const old=it.imagePath; next.imagePath = await uploadImage(pendingImg, it.id); if(old) sb.storage.from('images').remove([old]); } catch(err){ toast('อัปโหลดรูปไม่สำเร็จ'); } }
    else if (pendingImg==='remove' && it.imagePath){ sb.storage.from('images').remove([it.imagePath]); next.imagePath=''; }
    closeDlg(); await save('items', next); toast('บันทึกแล้ว'); }
  else if (f.id==='dlgBoard'){ const name=$('#dbName').value.trim(); if(!name) return; const col=$('#dbCol .on')?.dataset.col; const id=f.dataset.id; const b=id?S.boards.get(id):null;
    const emoji=$('#dbEmoji').value.trim();
    const obj = b ? {...b, name, color:col, emoji} : {id:uid('b'), name, color:col, emoji, cover:'', order:S.boards.size+1};
    if (pendingCover instanceof File){ try { obj.cover = await uploadImage(pendingCover, 'board-'+obj.id); if (b?.cover) sb.storage.from('images').remove([b.cover]); } catch(err){ toast('อัปโหลดรูปปกไม่สำเร็จ'); } }
    else if (pendingCover==='auto' && b?.cover){ sb.storage.from('images').remove([b.cover]); obj.cover=''; }
    pendingCover=null;
    save('boards', obj); closeDlg(); toast(b?'บันทึกบอร์ดแล้ว':'สร้างบอร์ดแล้ว'); if(!b) go({name:'list', board:obj.id, type:'all'}); }
});
let qT;
document.addEventListener('input', e => {
  const id=e.target.id;
  if (id==='q'){ S.q=e.target.value; $('#searchBox').classList.toggle('has', !!S.q); if(S.view.name==='home'||S.view.name==='boards') S.view={name:'list',type:'all'}; S.limit=PAGE; clearTimeout(qT); qT=setTimeout(render, 120); }
  if (id==='qsText'){ S.draft=e.target.value; autoGrow(e.target); $('#capx')?.classList.toggle('on', !!S.draft.trim()); $('#qsNote')?.classList.toggle('hide', !/https?:\/\//.test(S.draft)); }
  if (id==='qsNote') S.draftNote=e.target.value;
  if (id==='nBody'){ const t=e.target; const ch=e.data;
    if (ch===' ' || e.inputType==='insertLineBreak' || e.inputType==='insertParagraph'){ const c=t.selectionStart, a=t.value.slice(0,c), b=t.value.slice(c); const na=normalizeText(a); if (na!==a){ t.value=na+b; t.setSelectionRange(na.length, na.length); } }
    autoGrow2(t); checkPop(t); queueNote(); }
  if (id==='nTitle') queueNote();
});
document.addEventListener('keydown', onNoteKey, true);
$('#ov').addEventListener('click', e => { if(e.target.id==='ov') closeDlg(); });
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); $('#q').focus(); $('#q').select(); }
  else if (e.key==='/' && !typing){ e.preventDefault(); $('#q').focus(); }
  else if (e.key==='Escape'){ if($('#ov').classList.contains('open')) closeDlg(); else if(document.activeElement?.id==='q'){ S.q=''; $('#q').value=''; $('#searchBox').classList.remove('has'); $('#q').blur(); render(); } }
  else if (e.key==='Enter' && !e.shiftKey && !e.isComposing && document.activeElement?.id==='qsText' && (e.ctrlKey||e.metaKey||!/\n/.test(S.draft))){ e.preventDefault(); $('#qsForm').requestSubmit(); }
});
document.addEventListener('paste', e => {
  const file = [...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'))?.getAsFile();
  const dlgOpen = $('#ov').classList.contains('open');
  if (file){ if (ED) return; e.preventDefault(); if (dlgOpen && $('#imgPrev')) setPending(file); else { dlgSave(''); setPending(file); } return; }
  if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName) || dlgOpen) return;
  const txt = e.clipboardData?.getData('text'); if(txt){ e.preventDefault(); dlgSave(txt); }
});
let dragN=0;
addEventListener('dragenter', e=>{ dragN++; $('#drop').classList.add('on'); });
addEventListener('dragleave', e=>{ if(--dragN<=0){ dragN=0; $('#drop').classList.remove('on'); } });
addEventListener('dragover', e=>e.preventDefault());
addEventListener('drop', e=>{ e.preventDefault(); dragN=0; $('#drop').classList.remove('on');
  const file = [...(e.dataTransfer.files||[])].find(f=>f.type.startsWith('image/'));
  const txt = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
  if (file){ if(!$('#ov').classList.contains('open')) dlgSave(txt||''); setPending(file); }
  else if (txt) dlgSave(txt.split('\n').filter(l=>!l.startsWith('#')).join('\n'));
});
document.addEventListener('visibilitychange', ()=>{
  if (document.visibilityState==='hidden'){ if(ED) flushNote(); return; }
  if (USER && S.mode==='ready' && !ED && Date.now()-S.lastLoad > 60000) loadAll();
});
addEventListener('pagehide', ()=>{ if(ED) flushNote(); });

/* ---------- auth ---------- */
let signUpMode = false;
function showLogin(on){ $('#login').classList.toggle('on', on); }
$('#lgSwitch').onclick = () => { signUpMode=!signUpMode; $('#lgBtn').textContent = signUpMode?'สมัครบัญชี':'ล็อกอิน'; $('#lgSwitch').textContent = signUpMode?'มีบัญชีแล้ว? ล็อกอิน':'ยังไม่มีบัญชี? สมัครครั้งแรก'; $('#lgErr').textContent=''; };
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email=$('#lgEmail').value.trim(), password=$('#lgPass').value; $('#lgErr').textContent=''; $('#lgBtn').disabled=true;
  const r = signUpMode ? await sb.auth.signUp({email, password, options:{emailRedirectTo: location.origin+location.pathname}}) : await sb.auth.signInWithPassword({email, password});
  $('#lgBtn').disabled=false;
  if (r.error){ $('#lgErr').textContent = /Invalid login/.test(r.error.message)?'อีเมลหรือรหัสผ่านไม่ถูกต้อง':/not confirmed/i.test(r.error.message)?'ยังไม่ได้ยืนยันอีเมล เปิดอีเมลแล้วกดลิงก์ยืนยันก่อน':r.error.message; return; }
  if (signUpMode && !r.data.session){ $('#loginMsg').textContent='สมัครแล้ว เปิดอีเมลแล้วกดลิงก์ยืนยัน จากนั้นกลับมาล็อกอิน'; signUpMode=true; $('#lgSwitch').click(); }
});
function start(){
  icons();
  if (!sb || /YOUR-PROJECT/.test(CFG.SUPABASE_URL||'')){ setSync('err','ยังไม่ได้ตั้งค่า Supabase'); $('#view').innerHTML='<div class="empty-st"><h3>ยังไม่ได้ตั้งค่า</h3><div>ใส่ค่า Supabase ในไฟล์ config.js</div></div>'; return; }
  if (readCache()) setSync('', 'กำลังอัปเดต…');
  render();
  sb.auth.onAuthStateChange((ev, session) => {
    const u = session?.user || null;
    if (u && u.id !== USER?.id){
      USER=u; showLogin(false);
      if (S.cacheUid && S.cacheUid!==u.id){ S.items.clear(); S.boards.clear(); S.pending.clear(); S.mode='wait'; render(); }
      S.cacheUid=u.id; setTimeout(loadAll, 0);
    }
    if (!u){ USER=null; S.items.clear(); S.boards.clear(); S.pending.clear(); S.mode='wait'; showLogin(true); try{ localStorage.removeItem(CACHE_KEY); }catch(e){} }
  });
}
start();
if ('serviceWorker' in navigator && location.protocol==='https:'){
  navigator.serviceWorker.register('sw.js').then(reg=>{ document.addEventListener('visibilitychange', ()=>{ if (!document.hidden) reg.update().catch(()=>{}); }); }).catch(()=>{});
  // a new version took over: reload once so it shows now (not while typing)
  let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange', ()=>{ if (reloaded) return; reloaded=true; const busy = ED || /INPUT|TEXTAREA/.test(document.activeElement?.tagName||''); if (!busy) location.reload(); });
}

/* ---------- theme (auto follows iPhone setting) ---------- */
function getTheme(){ try { return localStorage.getItem('keepme-theme')||'auto'; } catch(e){ return 'auto'; } }
function setTheme(t){ try { localStorage.setItem('keepme-theme', t); } catch(e){} if (t==='auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme=t; syncThemeColor(); }
function themeName(){ return {auto:'อัตโนมัติ', light:'สว่าง', dark:'มืด'}[getTheme()]; }
function themeIco(){ return {auto:'sun-moon', light:'sun', dark:'moon'}[getTheme()]; }
function syncThemeColor(){ const m=document.querySelector('meta[name=theme-color]'); if(m) m.content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()||'#F3F7FB'; }
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeColor); } catch(e){}
syncThemeColor();
/* ---------- board emoji / cover picker, note colour ---------- */
var pendingCover=null;
document.addEventListener('click', e => {
  const em=e.target.closest('[data-em]'); if (em){ $('#dbEmoji').value=em.dataset.em; $$('#dbEmGrid button').forEach(b=>b.classList.toggle('on', b===em)); return; }
  if (e.target.closest('[data-act="cvAuto"]')){ pendingCover='auto'; $('#dbCvPv').textContent='ใช้รูปจากรายการล่าสุด'; return; }
  const nc=e.target.closest('[data-nc]'); if (nc && ED){ $$('#nCol button').forEach(b=>b.classList.toggle('on', b===nc)); const dl=$('#dlg'); [...dl.classList].filter(c=>c.startsWith('nc-')).forEach(c=>dl.classList.remove(c)); if(nc.dataset.nc) dl.classList.add('nc-'+nc.dataset.nc); queueNote(); }
});
document.addEventListener('change', e => {
  if (e.target.id==='dbCover' && e.target.files[0]){ pendingCover=e.target.files[0]; $('#dbCvPv').innerHTML=`<img src="${URL.createObjectURL(pendingCover)}" alt="">`; }
});

/* ---------- meetings: history + follow-up ---------- */
function meetings(){ return live().filter(isMeeting).sort(byNew); }
function meetStats(m){
  const lines=checkLines(m.note).filter(c=>!c.linked), items=live().filter(x=>x.src===m.id && x.task), t=today();
  const all=lines.length+items.length, done=lines.filter(c=>c.done).length+items.filter(x=>x.task==='done').length;
  const late=lines.filter(c=>!c.done&&c.due&&c.due<t).length+items.filter(x=>x.task!=='done'&&x.due&&x.due<t).length;
  return {all, done, open:all-done, late};
}
function meetRow(m){ const s=meetStats(m);
  return `<button class="mrow" data-act="open" data-id="${esc(m.id)}"><span class="md">${fmtDate(m.createdAt)}</span><b>${hl(m.title||'ประชุม')}</b><span class="ms">${s.all?`งาน ${s.all} · เสร็จ ${s.done}${s.open?` · ค้าง ${s.open}`:''}${s.late?` · <i class="late">เลยกำหนด ${s.late}</i>`:''}`:'ไม่มีงานที่ต้องทำ'}</span></button>`; }
function vMeetings(){
  const ms=meetings().filter(matches);
  if (!ms.length) return `<div class="empty-st">${ico('notebook-pen')}<h3>${S.q?'ไม่พบการประชุม':'ยังไม่มีบันทึกประชุม'}</h3><div><button class="btn p" data-act="meeting">${ico('plus')}จดประชุม</button></div></div>`;
  return `<div class="mlist">${ms.map(meetRow).join('')}</div><p class="hint" style="margin-top:14px">แตะการประชุมเพื่อเปิดบันทึก · กด "ติดตาม" ที่งานเพื่อจดความคืบหน้า</p>`;
}
function dlgFollow(id){
  const it=S.items.get(id); if(!it) return;
  const src=it.src && S.items.get(it.src);
  const hist=(it.note||'').split('\n').filter(l=>l.startsWith('▸ ')).reverse();
  openDlg(`<h2>ติดตามงาน</h2><p class="ftitle">${esc(it.title||'งาน')}</p>
    ${src?`<button type="button" class="btn s fsrc" data-act="open" data-id="${esc(src.id)}">📝 ดูต้นฉบับประชุม: ${esc(src.title||'')}</button>`:''}
    <form id="dlgFollow" data-id="${esc(id)}" style="display:contents">
      <div class="frow"><label class="field">สถานะ<select id="fuSt">${Object.entries(TASK_N).map(([k,n])=>`<option value="${k}" ${(it.task||'todo')===k?'selected':''}>${n}</option>`).join('')}</select></label>
        <label class="field">กำหนดส่ง<input type="date" id="fuDue" value="${esc(it.due||'')}"></label></div>
      <label class="field">ผู้รับผิดชอบ<input id="fuWho" value="${esc(it.owner||'')}" placeholder="เช่น ศูนย์โรคหัวใจ" autocomplete="off"></label>
      <label class="field">ความคืบหน้า / ปัญหาที่พบ<textarea id="fuTxt" rows="3" placeholder="เช่น โทรตามแล้ว รอเอกสารอีก 2 ชุด"></textarea></label>
      <div class="foot"><button type="button" class="btn g" data-act="open" data-id="${esc(id)}">เปิดโน้ตงาน</button><button type="button" class="btn g" data-act="close">ปิด</button><button class="btn p" type="submit">บันทึกการติดตาม</button></div>
    </form>
    <div class="fhist"><h3>ประวัติการติดตาม${hist.length?` <em>${hist.length}</em>`:''}</h3>${hist.length?hist.map(l=>`<div class="fh">${esc(l.slice(2))}</div>`).join(''):'<p class="hint">ยังไม่มีบันทึก</p>'}</div>`);
}
async function saveFollow(f){
  const it=S.items.get(f.dataset.id); if(!it) return;
  const st=$('#fuSt').value, due=$('#fuDue').value, who=$('#fuWho').value.trim(), txt=$('#fuTxt').value.trim().replace(/\s*\n\s*/g,' ');
  const bits=[];
  if ((due||'')!==(it.due||'')) bits.push(it.due&&due?`เลื่อนส่ง ${thShort(it.due)} → ${thShort(due)}`:due?`กำหนดส่ง ${thShort(due)}`:'ยกเลิกกำหนดส่ง');
  if (who!==(it.owner||'')) bits.push('ผู้รับผิดชอบ: '+(who||'-'));
  if (!txt && !bits.length && st===(it.task||'todo')){ toast('ยังไม่มีอะไรเปลี่ยน'); return; }
  const d=new Date(), stamp=`${d.getDate()} ${TH_M[d.getMonth()]} ${(d.getFullYear()+543)%100} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const line=`▸ ${stamp} · [${TASK_N[st]}] ${[...bits, txt].filter(Boolean).join(' · ')}`.trim();
  let note=(it.note||'').replace(/\s+$/,''); if(!/^## ติดตามงาน/m.test(note)) note=(note?note+'\n\n':'')+'## ติดตามงาน';
  const next={...it, task:st, due, owner:who, note:note+'\n'+line};
  closeDlg(); await save('items', next); syncSrcLine(next); toast('บันทึกการติดตามแล้ว');
}
document.addEventListener('click', e => {
  const tf=e.target.closest('[data-tf]'); if (tf){ S.view={...S.view, tf:tf.dataset.tf}; render(); return; }
  if (e.target.closest('[data-act="goMeet"]')) go({name:'tasks', tab:'meet'});
});
document.addEventListener('change', e => { if (e.target.id==='tWho'){ S.view={...S.view, who:e.target.value}; render(); } });
document.addEventListener('submit', e => { if (e.target.id==='dlgFollow'){ e.preventDefault(); saveFollow(e.target); } });


/* ---------- names for links that gave none ---------- */
function askTitle(id){
  const it=S.items.get(id); if(!it) return;
  let bar=$('#nameBar');
  if (!bar){ bar=document.createElement('form'); bar.id='nameBar'; bar.className='namebar'; document.body.appendChild(bar); }
  bar.dataset.id=id;
  bar.innerHTML=`<div class="nbt">${ico('pencil','ic xs')}ตั้งชื่อลิงก์นี้ <small>${esc(clip(it.site||host(it.url),40))}</small></div><div class="nbr"><input id="nbIn" placeholder="เช่น เว็บ AI ทำสไลด์" autocomplete="off" enterkeyhint="done" aria-label="ชื่อรายการ"><button class="btn p" type="submit">บันทึก</button><button type="button" class="ib" data-act="nbSkip" aria-label="ข้าม">${ico('x')}</button></div>`;
  $('#toast')?.classList.remove('on'); requestAnimationFrame(()=>bar.classList.add('on'));
  clearTimeout(bar._t); bar._t=setTimeout(()=>{ if (document.activeElement?.id!=='nbIn' && !$('#nbIn')?.value) hideNameBar(); }, 25000);
}
function hideNameBar(){ const b=$('#nameBar'); if(b){ b.classList.remove('on'); clearTimeout(b._t); } }
document.addEventListener('submit', e => { if (e.target.id!=='nameBar') return; e.preventDefault();
  const it=S.items.get(e.target.dataset.id), v=$('#nbIn').value.trim(); hideNameBar();
  if (it && v){ save('items', {...it, title:clip(v,120)}); toast('ตั้งชื่อแล้ว'); } });
async function retitleAll(){
  if (bulkRunning) return;
  const todo = live().filter(i=>isGenericTitle(i) && metaWanted(i));
  if (!todo.length){ toast('ทุกรายการมีชื่อแล้ว'); return; }
  bulkRunning=true; const total=todo.length; let done=0, ok=0; todo.forEach(i=>noPreview.delete(i.id));
  toast(`กำลังดึงชื่อ 0/${total}…`);
  const worker = async () => { while (todo.length){ const it=todo.shift(); const before=S.items.get(it.id)?.title; await fetchPreview(it, true); if (S.items.get(it.id)?.title!==before) ok++; done++; if (done%4===0) render(); const t=$('#toast'); t.classList.add('on'); t.textContent=`กำลังดึงชื่อ ${done}/${total}…`; } };
  await Promise.all([worker(), worker(), worker()]);
  bulkRunning=false; render();
  toast(ok ? `ได้ชื่อจริง ${ok} จาก ${total} รายการ` : `ยังดึงชื่อไม่ได้ (${total} รายการ) — ตั้งชื่อเองได้ที่ปุ่มแก้ไข`);
}
/* ---------- screenshot attached in the capture box ---------- */
function setCapImg(f){
  if (S.capImgUrl) URL.revokeObjectURL(S.capImgUrl);
  S.capImg=f||null; S.capImgUrl = f ? URL.createObjectURL(f) : '';
  const el=$('#capImg'); if(!el) return;
  el.classList.toggle('hide', !f);
  el.innerHTML = f ? `<img src="${esc(S.capImgUrl)}" alt="">รูปแนบ <button type="button" data-act="capImgX" aria-label="เอารูปออก">${ico('x','ic xs')}</button>` : '';
  if (f) $('#capx')?.classList.add('on');
}
document.addEventListener('change', e => { if (e.target.id==='qsImg' && e.target.files[0]){ setCapImg(e.target.files[0]); e.target.value=''; } });

}
