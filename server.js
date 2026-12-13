const http = require('http'), crypto = require('crypto'), fs = require('fs')
const OWNER_USER = 'kira'
let db = { users: {}, msgs: [], rooms: [], statuses: [] }
try { db = JSON.parse(fs.readFileSync('data.json', 'utf8')) } catch {}
db.users ||= {}; db.msgs ||= []; db.rooms ||= []; db.statuses ||= []
db.secret ||= crypto.randomBytes(32).toString('hex')
const save = () => { try { fs.writeFileSync('data.json', JSON.stringify(db)) } catch {} }
save()
const hash = (s, salt) => crypto.createHash('sha256').update(salt + ':' + s).digest('hex')
const cleanUser = u => String(u || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20)
const json = (res, o) => { res.writeHead(200, {'Content-Type':'application/json'}); res.end(JSON.stringify(o)) }
const body = req => new Promise(r => { let d=''; req.on('data',c=>{ d+=c; if (d.length > 12e6) req.destroy() }); req.on('end',()=>{ try{r(JSON.parse(d))}catch{r({})} }) })
function sign(u) {
  const exp = Date.now() + 30 * 86400000
  return u + '.' + exp + '.' + crypto.createHmac('sha256', db.secret).update(u + '.' + exp).digest('hex')
}
function who(token) {
  const p = String(token || '').split('.')
  if (p.length !== 3 || Number(p[1]) < Date.now()) return null
  const sig = crypto.createHmac('sha256', db.secret).update(p[0] + '.' + p[1]).digest('hex')
  return sig === p[2] && db.users[p[0]] && !db.users[p[0]].banned ? p[0] : null
}
const pub = u => { const x = db.users[u]; if (!x) return null
  return { user: u, name: x.name, bio: x.bio || '', avatar: x.avatar || '',
    owner: u === OWNER_USER, verified: u === OWNER_USER || !!x.verified } }
const dmRoom = (a, b) => 'dm:' + [a, b].sort().join(':')
function canRead(me, room) {
  if (room === 'public') return true
  if (room.startsWith('dm:')) return room.split(':').slice(1).includes(me)
  const r = db.rooms.find(x => x.id === room)
  return !!r
}
function canPost(me, room) {
  if (!canRead(me, room)) return false
  const r = db.rooms.find(x => x.id === room)
  if (r && r.type === 'channel') return r.owner === me
  if (r && r.type === 'group') return r.members.includes(me)
  return true
}

const PAGE = `<!doctype html><html lang="ar" dir="rtl" translate="no"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>SHADOW Chat Pro</title>
<meta name="google" content="notranslate"><meta name="theme-color" content="#07030f">
<style>
@import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap');
*{box-sizing:border-box;max-width:100%}
body{margin:0;padding:16px 16px 104px;color:#f2f2ff;font-family:Tajawal,sans-serif;min-height:100vh;
background:radial-gradient(900px 500px at 85% -5%,rgba(168,85,247,.32),transparent 60%),
radial-gradient(800px 500px at 5% 30%,rgba(34,211,238,.2),transparent 60%),#07030f}
body.light{color:#1b1430;background:radial-gradient(900px 500px at 85% -5%,rgba(168,85,247,.25),transparent 60%),
radial-gradient(800px 500px at 5% 30%,rgba(34,211,238,.28),transparent 60%),#f4f1ff}
#lights{position:fixed;inset:0;z-index:0;pointer-events:none}
body>*{position:relative;z-index:1}
.head{display:flex;align-items:center;gap:10px}.head .sp{flex:1}
.logo{width:54px;height:54px;border-radius:16px;display:flex;align-items:center;justify-content:center;
font-weight:900;font-size:19px;background:rgba(19,16,38,.85);border:1px solid rgba(168,85,247,.6);
box-shadow:0 0 20px rgba(168,85,247,.5)}
.title{font-size:21px;font-weight:800}.me{color:#a5a5c4;font-size:13px}
body.light .me{color:#5b5478}
.card{background:rgba(19,16,38,.8);border:1px solid rgba(168,85,247,.35);border-radius:22px;
padding:18px;margin:14px 0}
body.light .card{background:rgba(255,255,255,.85)}
.sub{color:#a5a5c4;line-height:1.9;font-size:14px}
body.light .sub{color:#5b5478}
input,textarea{background:rgba(7,3,15,.85);color:#fff;border:1px solid rgba(34,211,238,.4);
border-radius:16px;padding:15px;margin:8px 0;width:100%;font-size:16px;outline:none;font-family:inherit}
body.light input,body.light textarea{background:#fff;color:#1b1430}
@keyframes glowBtn{0%,100%{box-shadow:0 0 8px rgba(34,197,94,.25)}
50%{box-shadow:0 0 26px rgba(34,197,94,.8)}}
button{background:linear-gradient(180deg,#0b1f14,#05130b);color:#4ade80;border:1px solid #22c55e;
border-radius:14px;padding:14px 18px;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer;
animation:glowBtn 2.4s ease-in-out infinite}
button.ghost{background:rgba(7,3,15,.8);color:#22d3ee;border-color:rgba(34,211,238,.6)}
body.light button.ghost{background:#ecfeff;color:#0369a1}
button.wide{width:100%}
.iconBtn{width:52px;height:52px;border-radius:16px;font-size:20px;padding:0}
.chips{display:flex;gap:9px;margin:12px 0;overflow-x:auto;padding-bottom:2px}
.chip{padding:9px 18px;border-radius:99px;border:1px solid rgba(168,85,247,.45);cursor:pointer;
font-weight:700;white-space:nowrap}
.chip.on{border-color:#22d3ee;color:#22d3ee;box-shadow:0 0 14px rgba(34,211,238,.4)}
.sec{color:#a5a5c4;font-weight:700;margin:18px 2px 8px}
.item{display:flex;align-items:center;gap:13px;padding:13px 4px;cursor:pointer;
border-bottom:1px solid rgba(168,85,247,.18)}
.ava{width:58px;height:58px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;
font-weight:900;font-size:19px;color:#07030f;overflow:hidden;
background:linear-gradient(135deg,#e9d5ff,#67e8f9)}
.ava img{width:100%;height:100%;object-fit:cover}
.ava.ownerRing{box-shadow:0 0 0 2px #07030f,0 0 0 4px #fbbf24,0 0 26px rgba(251,191,36,.85)}
.item b{font-size:17px}
.last{color:#a5a5c4;font-size:13px;margin-top:3px;white-space:nowrap;overflow:hidden;
text-overflow:ellipsis;max-width:60vw}
body.light .last{color:#5b5478}
.check{display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;
border-radius:50%;background:#0ea5e9;color:#fff;font-size:12px;font-weight:900;
vertical-align:-3px;margin-right:5px;box-shadow:0 0 10px rgba(14,165,233,.8)}
.ownerTag{display:inline-block;background:linear-gradient(135deg,#f59e0b,#fbbf24);color:#451a03;
font-size:12px;font-weight:900;padding:3px 12px;border-radius:99px;margin-top:6px;
box-shadow:0 0 16px rgba(251,191,36,.6)}
#fab{position:fixed;bottom:100px;left:18px;width:64px;height:64px;border-radius:50%;font-size:24px;padding:0;z-index:14}
nav{position:fixed;bottom:10px;right:10px;left:10px;display:flex;justify-content:space-around;text-align:center;
background:rgba(13,9,30,.95);border:1px solid rgba(168,85,247,.45);border-radius:24px;padding:10px 0;z-index:15}
body.light nav{background:rgba(255,255,255,.95)}
nav a{color:#a5a5c4;text-decoration:none;font-size:13px;line-height:1.7;flex:1;cursor:pointer}
nav a.on{color:#22d3ee;font-weight:800}
.sheet{display:none;position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:20}
.sheet .box{position:absolute;bottom:0;right:0;left:0;background:#130f26;max-height:88vh;overflow:auto;
border-top:1px solid rgba(168,85,247,.55);border-radius:28px 28px 0 0;padding:20px 18px}
body.light .sheet .box{background:#fff}
.menuItem{display:flex;align-items:center;gap:14px;padding:16px 2px;font-size:17px;font-weight:700;
cursor:pointer;border-bottom:1px solid rgba(168,85,247,.2)}
.menuItem .ic{width:52px;height:52px;border-radius:16px;flex:none;display:flex;align-items:center;
justify-content:center;font-size:15px;font-weight:900;background:rgba(124,58,237,.25);
border:1px solid rgba(168,85,247,.5)}
.view{display:none}.view.on{display:block}
#msgs{display:flex;flex-direction:column;gap:9px;padding:12px 0 92px}
.msg{max-width:80%;padding:10px 14px;border-radius:18px;line-height:1.7;overflow-wrap:anywhere;
background:rgba(19,16,38,.88);border:1px solid rgba(168,85,247,.35);align-self:flex-start}
body.light .msg{background:#fff}
.msg.mine{align-self:flex-end;color:#fff;border-color:transparent;
background:linear-gradient(135deg,rgba(124,58,237,.92),rgba(8,145,178,.92));
box-shadow:0 0 18px rgba(124,58,237,.45)}
.msg .from{font-size:12px;color:#22d3ee;font-weight:800;cursor:pointer}
.msg.mine .from{color:#cffafe}
.msg .at{font-size:11px;opacity:.65;text-align:left}
.msg img{width:100%;border-radius:14px;margin:4px 0}
.msg audio{width:230px;max-width:100%}
.quote{border-right:3px solid #22d3ee;background:rgba(34,211,238,.1);border-radius:8px;
padding:6px 10px;font-size:13px;margin-bottom:6px;opacity:.9}
#composer{position:fixed;bottom:10px;right:10px;left:10px;display:none;gap:8px;z-index:16;align-items:center}
#composer input{margin:0;border-radius:99px}
#composer button{border-radius:50%;width:54px;height:54px;flex:none;padding:0;font-size:18px}
#replyBar{display:none;position:fixed;bottom:76px;right:10px;left:10px;z-index:16;
background:rgba(19,16,38,.95);border:1px solid rgba(34,211,238,.5);border-radius:14px;padding:10px 14px}
#toast{position:fixed;bottom:104px;right:50%;transform:translateX(50%);background:#0b1f14;color:#4ade80;
border:1px solid #22c55e;font-weight:800;padding:11px 20px;border-radius:14px;opacity:0;transition:.3s;
pointer-events:none;white-space:nowrap;z-index:40}
.statusRow{display:flex;gap:14px;overflow-x:auto;padding:6px 2px}
.statusItem{text-align:center;cursor:pointer;flex:none;width:74px}
.statusItem .ava{margin:0 auto;box-shadow:0 0 0 2px #07030f,0 0 0 4px #a855f7}
.statusItem .nm{font-size:12px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bigAva{width:132px;height:132px;font-size:46px;margin:10px auto}
.setItem{display:flex;align-items:center;gap:14px;padding:16px 2px;cursor:pointer;
border-bottom:1px solid rgba(168,85,247,.18)}
.setItem b{font-size:17px}.setItem .d{color:#a5a5c4;font-size:13px;margin-top:3px;line-height:1.7}
.small{padding:8px 13px;font-size:13px;border-radius:11px}
</style></head><body translate="no">
<script>if(localStorage.getItem('theme')==='light')document.body.classList.add('light')</script>
<canvas id="lights"></canvas>

<div class="view" id="view-auth">
<div style="text-align:center;padding:36px 0 6px">
<div class="logo" style="margin:0 auto 14px;width:86px;height:86px;font-size:28px;border-radius:24px">SH</div>
<div style="font-size:30px;font-weight:800">SHADOW Chat Pro</div>
<div class="sub">غرفة عامة ومحادثات ومجموعات وقنوات وحالات</div>
</div>
<div class="card">
<label>اسمك</label><input id="aName" placeholder="اسمك اللي هيظهر للناس">
<label>اليوزر</label><input id="aUser" placeholder="kira" dir="ltr" style="text-align:left">
<label>كلمة السر</label><input id="aPass" type="password" placeholder="كلمة السر">
<button class="wide" onclick="auth('register')">إنشاء حساب</button>
<button class="ghost wide" style="margin-top:10px" onclick="auth('login')">عندي حساب، دخول</button>
</div></div>

<div class="view" id="view-home">
<div class="head">
<button class="ghost iconBtn" id="avaBtn" onclick="showView('settings')">S</button>
<button class="ghost iconBtn" onclick="openSheet('newSheet')">+</button>
<div class="sp"></div>
<div style="text-align:left"><div class="title">SHADOW Chat Pro</div><div class="me" id="meUser">@</div></div>
<div class="logo">SH</div>
</div>
<div class="sec">الحالات</div>
<div class="statusRow" id="statusRow"></div>
<input id="search" placeholder="ابحث باليوزر أو باسم مجموعة أو قناة" oninput="renderHome()">
<div class="chips">
<div class="chip on" onclick="pickChip(this,'all')">الكل</div>
<div class="chip" onclick="pickChip(this,'dm')">المحادثات</div>
<div class="chip" onclick="pickChip(this,'group')">المجموعات</div>
<div class="chip" onclick="pickChip(this,'channel')">القنوات</div>
</div>
<div id="homeList"></div>
<button id="fab" onclick="openSheet('peopleSheet')">+</button>
</div>

<div class="view" id="view-chat">
<div class="head">
<button class="ghost iconBtn" onclick="closeChat()">‹</button>
<button class="ghost small" id="joinBtn" style="display:none" onclick="joinRoom()">انضمام</button>
<div class="sp"></div>
<div style="text-align:left"><div class="title" id="chatTitle"></div><div class="me" id="chatSub"></div></div>
<div class="ava" id="chatAva" style="width:54px;height:54px">SH</div>
</div>
<div id="msgs"></div>
<div id="replyBar"><span id="replyText"></span>
<button class="ghost small" style="float:left" onclick="cancelReply()">إلغاء</button></div>
<div id="composer">
<button class="ghost" onclick="document.getElementById('imgFile').click()" title="صورة">+</button>
<input id="imgFile" type="file" accept="image/*" style="display:none" onchange="sendImage(this)">
<button class="ghost" id="recBtn" onclick="toggleRec()" title="ريكورد">●</button>
<input id="msgInput" placeholder="اكتب رسالة" onkeydown="if(event.key==='Enter')sendMsg()">
<button onclick="sendMsg()">➤</button>
</div></div>

<div class="view" id="view-settings">
<div class="head"><button class="ghost iconBtn" onclick="showView('home')">‹</button></div>
<div style="text-align:center;margin:14px 0">
<div class="sub" style="letter-spacing:3px">SHADOW CHAT PRO</div>
<div style="font-size:28px;font-weight:800">مركز الإعدادات والخصوصية</div>
</div>
<div class="card" style="text-align:center">
<div class="ava bigAva" id="setAva">S</div>
<div id="setName" style="font-size:21px;font-weight:800"></div>
<div class="me" id="setUser"></div>
<div id="setBadge"></div>
<div class="sub" id="setBio"></div>
</div>
<div class="card">
<div class="setItem" onclick="editProfile()"><span class="menuItem" style="border:0;padding:0"><span class="ic">حساب</span></span>
<div style="flex:1"><b>الحساب</b><div class="d">الاسم والصورة والنبذة</div></div><span>‹</span></div>
<div class="setItem" onclick="toggleTheme()"><span class="menuItem" style="border:0;padding:0"><span class="ic">مظهر</span></span>
<div style="flex:1"><b>المظهر</b><div class="d">دارك مود ولايت مود</div></div><span>‹</span></div>
<div class="setItem" onclick="openSheet('peopleSheet')"><span class="menuItem" style="border:0;padding:0"><span class="ic">ناس</span></span>
<div style="flex:1"><b>جهات الاتصال</b><div class="d">ابحث باليوزر وابدأ محادثة</div></div><span>‹</span></div>
</div>
<button class="wide" style="background:rgba(30,5,12,.9);color:#fb7185;border-color:rgba(251,113,133,.65)" onclick="logout()">تسجيل الخروج</button>
</div>

<div class="sheet" id="newSheet" onclick="if(event.target===this)this.style.display='none'">
<div class="box">
<div class="head"><button class="ghost iconBtn" onclick="closeSheets()">✕</button><div class="sp"></div><b style="font-size:19px">جديد</b></div>
<div class="menuItem" onclick="newStatus()"><span class="ic">حالة</span>حالة جديدة</div>
<div class="menuItem" onclick="newRoom('group')"><span class="ic">جروب</span>مجموعة جديدة</div>
<div class="menuItem" onclick="newRoom('channel')"><span class="ic">قناة</span>قناة جديدة</div>
<div class="menuItem" onclick="closeSheets();pickChip(document.querySelectorAll('.chip')[3],'channel')"><span class="ic">بحث</span>استكشاف القنوات</div>
</div></div>

<div class="sheet" id="peopleSheet" onclick="if(event.target===this)this.style.display='none'">
<div class="box">
<div class="head"><button class="ghost iconBtn" onclick="closeSheets()">✕</button><div class="sp"></div>
<b style="font-size:19px" id="peopleTitle">جهات الاتصال</b></div>
<input id="pSearch" placeholder="اكتب يوزر صاحبك" dir="ltr" style="text-align:left">
<button class="wide" onclick="startDM()">ابدأ محادثة</button>
<div id="people"></div>
</div></div>

<div class="sheet" id="profileSheet" onclick="if(event.target===this)this.style.display='none'">
<div class="box" style="text-align:center">
<div class="ava bigAva" id="profAva">S</div>
<div id="profName" style="font-size:23px;font-weight:800"></div>
<div class="me" id="profUser"></div>
<div id="profBadge"></div>
<div class="sub" id="profBio"></div>
<button class="wide" id="profChat" style="margin-top:14px">مراسلة</button>
<button class="ghost wide" style="margin-top:9px" onclick="closeSheets()">إغلاق</button>
</div></div>

<nav id="mainNav">
<a onclick="showView('settings')">الإعدادات</a>
<a onclick="showView('settings')">الملف الشخصي</a>
<a class="on" onclick="showView('home')">المحادثات</a>
</nav>
<div id="toast"></div>
<script>
const $=id=>document.getElementById(id)
let token=localStorage.getItem('shadowToken')||'',me=null,home={chats:[],rooms:[]},filter='all'
let curRoom='',curTitle='',poll=null,replyTo=null,rec=null,chunks=[]
function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;setTimeout(()=>e.style.opacity=0,2600)}
function esc(s){return String(s||'').replace(/[<>&"]/g,'')}
function badge(u){return u&&u.verified?'<span class="check">✓</span>':''}
function avaHTML(u,cls){
const inner=u&&u.avatar?'<img src="'+u.avatar+'">':esc((u?u.name:'S').slice(0,1).toUpperCase())
return '<div class="ava '+(cls||'')+(u&&u.owner?' ownerRing':'')+'">'+inner+'</div>'
}
const cv=$('lights'),ctx=cv.getContext('2d');let dots=[]
function sizeLights(){cv.width=innerWidth;cv.height=innerHeight;
dots=Array.from({length:60},()=>({x:Math.random()*cv.width,y:Math.random()*cv.height,
r:Math.random()*2+0.6,s:Math.random()*0.4+0.1,p:Math.random()*6.28,
c:['#a855f7','#22d3ee','#ec4899'][Math.floor(Math.random()*3)]}))}
sizeLights();addEventListener('resize',sizeLights)
;(function draw(t){ctx.clearRect(0,0,cv.width,cv.height)
for(const d of dots){d.y-=d.s;if(d.y<-4){d.y=cv.height+4;d.x=Math.random()*cv.width}
ctx.globalAlpha=0.3+0.6*Math.abs(Math.sin(t/900+d.p));ctx.fillStyle=d.c
ctx.shadowColor=d.c;ctx.shadowBlur=10
ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,6.28);ctx.fill()}
ctx.globalAlpha=1;requestAnimationFrame(draw)})(0)
function toggleTheme(){const l=document.body.classList.toggle('light')
localStorage.setItem('theme',l?'light':'dark')}
function openSheet(id){$(id).style.display='block';if(id==='peopleSheet')loadPeople()}
function closeSheets(){document.querySelectorAll('.sheet').forEach(e=>e.style.display='none')}
function showView(v){
document.querySelectorAll('.view').forEach(e=>e.classList.remove('on'))
$('view-'+v).classList.add('on')
$('mainNav').style.display=(v==='auth'||v==='chat')?'none':'flex'
if(v==='home')loadHome()
scrollTo(0,0)
}
async function api(path,data){
const r=await fetch(path,{method:data?'POST':'GET',
headers:{'Content-Type':'application/json','x-token':token},
body:data?JSON.stringify(data):undefined})
return r.json()
}
async function auth(kind){
const name=$('aName').value.trim(),user=$('aUser').value.trim().toLowerCase(),pass=$('aPass').value
if(user.length<3||pass.length<4)return toast('اليوزر 3 حروف على الأقل وكلمة السر 4')
const r=await api('/api/'+kind,{name,user,pass})
if(r.error)return toast(r.error)
token=r.token;me=r.me;localStorage.setItem('shadowToken',token);enter()
}
function enter(){
$('meUser').innerHTML='@'+me.user+(me.owner?' · المالك':'')
$('avaBtn').textContent=me.name.slice(0,1).toUpperCase()
$('setAva').outerHTML=avaHTML(me,'bigAva').replace('class="ava','id="setAva" class="ava')
$('setName').innerHTML=esc(me.name)+badge(me)
$('setUser').textContent='@'+me.user
$('setBadge').innerHTML=me.owner?'<span class="ownerTag">المالك</span>':''
$('setBio').textContent=me.bio||''
showView('home')
}
async function loadHome(){
const r=await api('/api/home');if(r.error)return
home=r;renderHome();renderStatuses(r.statuses||[])
}
function renderStatuses(list){
$('statusRow').innerHTML=
'<div class="statusItem" onclick="newStatus()"><div class="ava">+</div><div class="nm">حالتك</div></div>'+
list.map(s=>'<div class="statusItem" onclick="viewStatus(\\''+s.user+'\\')">'+avaHTML(s)+
'<div class="nm">'+esc(s.name)+'</div></div>').join('')
window._statuses=list
}
function viewStatus(u){
const s=(window._statuses||[]).find(x=>x.user===u);if(!s)return
alert(s.name+' @'+s.user+'\\n\\n'+(s.text||'حالة بصورة'))
}
function pickChip(el,f){filter=f
document.querySelectorAll('.chip').forEach(e=>e.classList.remove('on'));el.classList.add('on');renderHome()}
function renderHome(){
const q=$('search').value.trim().toLowerCase().replace('@','')
let html=''
if(filter==='all'&&!q)
html+='<div class="sec">الغرفة العامة</div><div class="item" onclick="openRoom(\\'public\\',\\'الغرفة العامة\\',\\'محادثة مفتوحة لكل الأعضاء\\')">'+
'<div class="ava">SH</div><div><b>الغرفة العامة</b><div class="last">محادثة مفتوحة لكل الأعضاء</div></div></div>'
const chats=home.chats.filter(c=>(filter==='all'||filter==='dm')&&
(!q||c.user.includes(q)||c.name.toLowerCase().includes(q)))
if(chats.length)html+='<div class="sec">محادثاتك</div>'+chats.map(c=>
'<div class="item" onclick="openDM(\\''+c.user+'\\')">'+avaHTML(c)+
'<div><b>'+esc(c.name)+badge(c)+'</b><div class="last">@'+c.user+' · '+esc(c.last)+'</div></div></div>').join('')
const rooms=home.rooms.filter(r=>(filter==='all'||filter===r.type)&&
(!q||r.name.toLowerCase().includes(q)))
if(rooms.length)html+='<div class="sec">المجموعات والقنوات</div>'+rooms.map(r=>
'<div class="item" onclick="openRoom(\\''+r.id+'\\',\\''+esc(r.name).replace(/'/g,'')+'\\',\\''+(r.type==='channel'?'قناة':'مجموعة')+' · '+r.members+' عضو\\')">'+
'<div class="ava">'+esc(r.name.slice(0,1))+'</div><div><b>'+esc(r.name)+'</b>'+
'<div class="last">'+(r.type==='channel'?'قناة':'مجموعة')+' · '+r.members+' عضو'+(r.joined?' · منضم':'')+'</div></div></div>').join('')
if(!html)html='<div class="sub" style="text-align:center;padding:26px 6px">مفيش حاجة هنا لسه</div>'
$('homeList').innerHTML=html
}
async function loadPeople(){
const r=await api('/api/people');const p=r.people||[]
$('peopleTitle').textContent='جهات الاتصال ('+p.length+')'
$('people').innerHTML=p.length?p.map(x=>
'<div class="item" onclick="openProfile(\\''+x.user+'\\')">'+avaHTML(x)+
'<div style="flex:1"><b>'+esc(x.name)+badge(x)+'</b><div class="last">@'+x.user+(x.owner?' · المالك':'')+'</div></div>'+
(me.owner?'<button class="ghost small" onclick="event.stopPropagation();adminAct(\\'verify\\',\\''+x.user+'\\')">توثيق</button>'+
'<button class="small" style="background:rgba(30,5,12,.9);color:#fb7185;border-color:rgba(251,113,133,.65)" onclick="event.stopPropagation();adminAct(\\'ban\\',\\''+x.user+'\\')">حظر</button>':'')+
'</div>').join('')
:'<div class="sub" style="text-align:center;padding:18px">لسه مفيش حد مسجل غيرك</div>'
}
async function adminAct(a,user){
if(!confirm('متأكد؟'))return
const r=await api('/api/admin',{a,user});toast(r.msg||r.error);loadPeople()
}
async function startDM(){
const u=$('pSearch').value.trim().toLowerCase().replace('@','')
if(!u)return toast('اكتب يوزر صاحبك')
openDM(u)
}
async function openDM(user){
const r=await api('/api/find?user='+encodeURIComponent(user))
if(r.error)return toast(r.error)
closeSheets()
openRoom(r.room,r.name,'@'+r.user,r)
}
async function openProfile(user){
const r=await api('/api/find?user='+encodeURIComponent(user))
if(r.error)return toast(r.error)
closeSheets()
$('profAva').outerHTML=avaHTML(r,'bigAva').replace('class="ava','id="profAva" class="ava')
$('profName').innerHTML=esc(r.name)+badge(r)
$('profUser').textContent='@'+r.user
$('profBadge').innerHTML=r.owner?'<span class="ownerTag">المالك</span>':(r.verified?'<span class="ownerTag" style="background:#0ea5e9;color:#fff">حساب موثق</span>':'')
$('profBio').textContent=r.bio||''
$('profChat').onclick=()=>{closeSheets();openRoom(r.room,r.name,'@'+r.user,r)}
$('profileSheet').style.display='block'
}
function openRoom(room,title,sub,person){
curRoom=room;curTitle=title
$('chatTitle').innerHTML=esc(title)+(person?badge(person):'')
$('chatSub').textContent=sub||''
$('chatAva').outerHTML=(person?avaHTML(person):'<div class="ava">SH</div>')
.replace('class="ava','id="chatAva" style="width:54px;height:54px" class="ava')
const r=home.rooms.find(x=>x.id===room)
$('joinBtn').style.display=r&&!r.joined?'block':'none'
showView('chat')
$('composer').style.display='flex'
loadMsgs();clearInterval(poll);poll=setInterval(loadMsgs,2500)
}
async function joinRoom(){
const r=await api('/api/join',{room:curRoom})
toast(r.msg||r.error);$('joinBtn').style.display='none';loadHome()
}
function closeChat(){clearInterval(poll);curRoom='';cancelReply()
$('composer').style.display='none';showView('home')}
async function loadMsgs(){
if(!curRoom)return
const r=await api('/api/msgs?room='+encodeURIComponent(curRoom))
const list=r.msgs||[]
const near=innerHeight+scrollY>document.body.scrollHeight-240
$('msgs').innerHTML=list.length?list.map(m=>
'<div class="msg'+(m.from===me.user?' mine':'')+'" ondblclick="setReply(\\''+m.id+'\\',\\''+esc(m.text||'صورة').replace(/'/g,'').slice(0,40)+'\\')">'+
(m.from!==me.user?'<div class="from" onclick="openProfile(\\''+m.from+'\\')">'+esc(m.name)+badge(m)+'</div>':'')+
(m.quote?'<div class="quote">'+esc(m.quote)+'</div>':'')+
(m.img?'<img src="'+m.img+'">':'')+
(m.audio?'<audio controls src="'+m.audio+'"></audio>':'')+
esc(m.text)+
'<div class="at">'+new Date(m.at).toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit'})+
(m.from===me.user||me.owner?' · <span style="cursor:pointer" onclick="delMsg(\\''+m.id+'\\')">حذف</span>':'')+
'</div></div>').join('')
:'<div class="sub" style="text-align:center;padding:30px">مفيش رسايل لسه، ابعت أول رسالة</div>'
if(near)scrollTo(0,document.body.scrollHeight)
}
function setReply(id,text){replyTo=id;$('replyText').textContent='رد على: '+text
$('replyBar').style.display='block';$('msgInput').focus()}
function cancelReply(){replyTo=null;$('replyBar').style.display='none'}
async function delMsg(id){
if(!confirm('تحذف الرسالة دي؟'))return
await api('/api/del-msg',{id});loadMsgs()
}
async function sendMsg(extra){
const t=$('msgInput').value.trim()
if(!t&&!extra)return
$('msgInput').value=''
const r=await api('/api/send',Object.assign({room:curRoom,text:t,replyTo},extra||{}))
cancelReply()
if(r.error)return toast(r.error)
loadMsgs()
}
function fileToData(f){return new Promise(r=>{const rd=new FileReader()
rd.onload=()=>r(rd.result);rd.readAsDataURL(f)})}
async function sendImage(input){
const f=input.files[0];input.value='';if(!f)return
if(f.size>3*1024*1024)return toast('الصورة كبيرة، آخرها 3 ميجا')
sendMsg({img:await fileToData(f)})
}
async function toggleRec(){
if(rec&&rec.state==='recording'){rec.stop();return}
try{
const stream=await navigator.mediaDevices.getUserMedia({audio:true})
rec=new MediaRecorder(stream);chunks=[]
rec.ondataavailable=e=>chunks.push(e.data)
rec.onstop=async()=>{
stream.getTracks().forEach(t=>t.stop())
$('recBtn').textContent='●'
const blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'})
if(blob.size>3*1024*1024)return toast('الريكورد طويل، قصره شوية')
sendMsg({audio:await fileToData(blob)})
}
rec.start();$('recBtn').textContent='■';toast('بيسجل، دوس تاني عشان تبعت')
}catch(e){toast('المتصفح رفض الميكروفون')}
}
async function newRoom(type){
closeSheets()
const name=prompt(type==='channel'?'اسم القناة':'اسم المجموعة')
if(!name||!name.trim())return
const r=await api('/api/create-room',{type,name:name.trim()})
if(r.error)return toast(r.error)
toast('اتعملت بنجاح');loadHome()
openRoom(r.id,r.name,(type==='channel'?'قناة':'مجموعة')+' · عضو واحد')
}
async function newStatus(){
closeSheets()
const text=prompt('اكتب حالتك، هتفضل 24 ساعة')
if(!text||!text.trim())return
const r=await api('/api/status',{text:text.trim()})
toast(r.msg||r.error);loadHome()
}
async function editProfile(){
const name=prompt('اسمك',me.name);if(name===null)return
const bio=prompt('نبذة عنك',me.bio||'');if(bio===null)return
const r=await api('/api/profile',{name:name.trim(),bio:bio.trim()})
if(r.error)return toast(r.error)
me=r.me;enter();showView('settings');toast('اتحفظ بروفايلك')
}
function logout(){localStorage.removeItem('shadowToken');token='';me=null;showView('auth')}
;(async()=>{
if(!token)return showView('auth')
const r=await api('/api/me')
if(r.error)return showView('auth')
me=r.me;enter()
})()
</script></body></html>`

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    return res.end(PAGE)
  }
  if (url.pathname === '/api/register' || url.pathname === '/api/login') {
    const d = await body(req)
    const user = cleanUser(d.user), pass = String(d.pass || '')
    if (user.length < 3 || pass.length < 4) return json(res, { error: 'اليوزر أو كلمة السر قصيرة' })
    const ex = db.users[user]
    if (url.pathname === '/api/register') {
      if (ex) return json(res, { error: 'اليوزر ده متاخد، جرب غيره' })
      const salt = crypto.randomBytes(8).toString('hex')
      db.users[user] = { name: String(d.name || user).trim().slice(0, 30) || user,
        bio: '', avatar: '', salt, pass: hash(pass, salt), at: Date.now() }
      save()
    } else if (!ex || ex.pass !== hash(pass, ex.salt) || ex.banned) {
      return json(res, { error: 'اليوزر أو كلمة السر غلط' })
    }
    return json(res, { token: sign(user), me: pub(user) })
  }
  const me = who(req.headers['x-token'])
  if (!me) return json(res, { error: 'سجل دخول الأول' })
  if (url.pathname === '/api/me') return json(res, { me: pub(me) })
  if (url.pathname === '/api/profile' && req.method === 'POST') {
    const d = await body(req)
    if (d.name) db.users[me].name = String(d.name).trim().slice(0, 30)
    db.users[me].bio = String(d.bio || '').trim().slice(0, 120)
    if (typeof d.avatar === 'string' && d.avatar.startsWith('data:image'))
      db.users[me].avatar = d.avatar.slice(0, 400000)
    save()
    return json(res, { me: pub(me) })
  }
  if (url.pathname === '/api/people')
    return json(res, { people: Object.keys(db.users).filter(u => u !== me).map(pub) })
  if (url.pathname === '/api/find') {
    const u = cleanUser(url.searchParams.get('user'))
    if (u === me) return json(res, { error: 'ده اليوزر بتاعك انت' })
    if (!db.users[u]) return json(res, { error: 'مش لاقي يوزر بالاسم ده' })
    return json(res, { ...pub(u), room: dmRoom(me, u) })
  }
  if (url.pathname === '/api/home') {
    const seen = {}
    for (const m of db.msgs) {
      if (!m.room.startsWith('dm:')) continue
      const parts = m.room.split(':').slice(1)
      if (!parts.includes(me)) continue
      const other = parts.find(x => x !== me)
      if (other) seen[other] = m
    }
    const cutoff = Date.now() - 24 * 3600000
    const latest = {}
    for (const s of db.statuses) if (s.at > cutoff) latest[s.user] = s
    return json(res, {
      chats: Object.entries(seen).sort((a, b) => b[1].at - a[1].at)
        .map(([u, m]) => ({ ...pub(u), last: (m.text || 'صورة أو ريكورد').slice(0, 40) })),
      rooms: db.rooms.map(r => ({ id: r.id, type: r.type, name: r.name,
        members: r.members.length, joined: r.members.includes(me), owner: r.owner })),
      statuses: Object.values(latest).filter(s => s.user !== me)
        .map(s => ({ ...pub(s.user), text: s.text, at: s.at }))
    })
  }
  if (url.pathname === '/api/create-room' && req.method === 'POST') {
    const d = await body(req)
    const type = d.type === 'channel' ? 'channel' : 'group'
    const name = String(d.name || '').trim().slice(0, 40)
    if (!name) return json(res, { error: 'اكتب اسم' })
    const room = { id: type + ':' + crypto.randomBytes(6).toString('hex'),
      type, name, owner: me, members: [me], at: Date.now() }
    db.rooms.unshift(room); save()
    return json(res, { id: room.id, name })
  }
  if (url.pathname === '/api/join' && req.method === 'POST') {
    const d = await body(req)
    const r = db.rooms.find(x => x.id === d.room)
    if (!r) return json(res, { error: 'مش لاقي المكان ده' })
    if (!r.members.includes(me)) { r.members.push(me); save() }
    return json(res, { msg: 'انضميت بنجاح' })
  }
  if (url.pathname === '/api/msgs') {
    const room = url.searchParams.get('room')
    if (!canRead(me, room)) return json(res, { error: 'مش مسموح' })
    return json(res, { msgs: db.msgs.filter(m => m.room === room).slice(-200)
      .map(m => ({ ...m, name: db.users[m.from]?.name || m.from,
        verified: m.from === OWNER_USER || !!db.users[m.from]?.verified })) })
  }
  if (url.pathname === '/api/send' && req.method === 'POST') {
    const d = await body(req)
    const room = String(d.room || '')
    if (!canPost(me, room))
      return json(res, { error: 'لازم تنضم الأول، والقناة صاحبها بس اللي بينشر' })
    const text = String(d.text || '').trim().slice(0, 1000)
    const img = typeof d.img === 'string' && d.img.startsWith('data:image') ? d.img : ''
    const audio = typeof d.audio === 'string' && d.audio.startsWith('data:audio') ? d.audio : ''
    if (!text && !img && !audio) return json(res, { error: 'الرسالة فاضية' })
    const orig = d.replyTo ? db.msgs.find(m => m.id === d.replyTo) : null
    db.msgs.push({ id: crypto.randomBytes(6).toString('hex'), room, from: me,
      text, img, audio, quote: orig ? (orig.text || 'صورة أو ريكورد').slice(0, 80) : '',
      at: Date.now() })
    db.msgs = db.msgs.slice(-5000); save()
    return json(res, { ok: true })
  }
  if (url.pathname === '/api/del-msg' && req.method === 'POST') {
    const d = await body(req)
    const m = db.msgs.find(x => x.id === d.id)
    if (!m || (m.from !== me && me !== OWNER_USER)) return json(res, { error: 'مش مسموح' })
    db.msgs = db.msgs.filter(x => x.id !== d.id); save()
    return json(res, { ok: true })
  }
  if (url.pathname === '/api/status' && req.method === 'POST') {
    const d = await body(req)
    const text = String(d.text || '').trim().slice(0, 200)
    if (!text) return json(res, { error: 'اكتب حاجة' })
    db.statuses.push({ user: me, text, at: Date.now() })
    db.statuses = db.statuses.slice(-500); save()
    return json(res, { msg: 'حالتك اتنشرت، هتفضل 24 ساعة' })
  }
  if (url.pathname === '/api/admin' && req.method === 'POST') {
    if (me !== OWNER_USER) return json(res, { error: 'للمالك بس' })
    const d = await body(req)
    const u = cleanUser(d.user)
    if (!db.users[u] || u === OWNER_USER) return json(res, { error: 'مش لاقي المستخدم' })
    if (d.a === 'verify') {
      db.users[u].verified = !db.users[u].verified; save()
      return json(res, { msg: db.users[u].verified ? 'بقى موثق' : 'اتشال التوثيق' })
    }
    if (d.a === 'ban') {
      db.users[u].banned = !db.users[u].banned; save()
      return json(res, { msg: db.users[u].banned ? 'اتحظر' : 'اتفك الحظر' })
    }
    return json(res, { error: 'أمر غلط' })
  }
  res.writeHead(404); res.end()
}).listen(process.env.PORT || 3000, () => console.log('SHADOW Chat Pro شغال'))