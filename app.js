const themes=['江上的晚霞','山里的清晨','月下的小舟']
const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder().decode(b)
const base64=a=>btoa(String.fromCharCode(...new Uint8Array(a)))
const binary=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const rnd=n=>crypto.getRandomValues(new Uint8Array(n))
const now=new Date(),year=now.getFullYear()
const today=year+' 年 '+(now.getMonth()+1)+' 月 '+now.getDate()+' 日'
let card=new URLSearchParams(location.search).get('card')
let observerCleanup,pending=null,lines=['','',''],step=0,theme=0,draft='',started=Date.now(),timer=0,active=0,nfcController
function picture(t){
 const [sky,sun,far,near,water]=[['#f8d1ae','#dc5d34','#c99570','#92513a','#426a6c'],['#dae6d6','#f3ac48','#8bb39c','#38665b','#83afaa'],['#24395e','#f6db99','#47587c','#263954','#4f7590']][t]
 return `<svg role="img" aria-label="${themes[t]}，AI 辅助绘制" viewBox="0 0 660 270" style="border-radius:13px"><rect width="660" height="270" fill="${sky}"/><circle cx="459" cy="91" r="55" fill="${sun}"/><path d="M0 105 Q91 46 173 100 T330 120 T510 130 Q590 69 660 103V200H0" fill="${far}"/><path d="M0 117L54 88 137 136 202 116 322 164 540 151 640 112 660 121V209H0" fill="${near}"/><path d="M0 162Q130 155 286 164T660 164V270H0" fill="${water}"/>
 ${Array.from({length:11},(_,i)=>`<path d="M${440-3*i+Math.sin(i)*23} ${174+8*i}h${45+5*i}" stroke="${sun}" opacity=".62" stroke-width="3" stroke-linecap="round"/>`).join('')}
 <path d="M102 218h147l-18 14H120Z" fill="#332c2b"/><path d="M185 207V113l-61 94Z" fill="#fff2ca"/><path d="M191 207v-73l41 73Z" fill="#edab68"/>
 ${t===2?Array.from({length:36},(_,i)=>`<circle cx="${10+i*137%633}" cy="${8+(i*i*17+i*23)%72}" r="${1+i%3*.5}" fill="#ffe9bc"/>`).join(''):'<path d="M0 39h161m-53 13h102m338 5h112" opacity=".42" stroke="#fff9ed" stroke-width="7" stroke-linecap="round"/>'}
 <path d="M276 57q9 -6 18 5q5 -13 19 -11M324 79q6 -7 14 2q3 -10 15 -10" fill="none" stroke="${near}" stroke-width="3"/>
 <text x="16" y="256" fill="white" stroke="#254446" stroke-width="3" paint-order="stroke" font-size="19">AI 辅助绘制 · Mark印</text></svg>`
}
const hasDraft=()=>!!(pending||draft||lines.some(Boolean)||$('line')?.value||$('draft')?.value)
const topOfPage=()=>{main.focus({preventScroll:true});window.scrollTo(0,0)}
window.addEventListener('beforeunload',e=>{if(!card&&hasDraft()){e.preventDefault();e.returnValue=''}})
function shell(){
 nav.innerHTML='<button class="plain" id="find">打开已有信笺</button><span class="tag" id="clock"></span><button class="plain" id="cancel">取消并清空</button>'
 bind('find',findLetter)
 bind('cancel',()=>{if(!hasDraft()||confirm('清空本页的原句和成稿？未保存的内容无法恢复。'))reset()})
 clearInterval(timer)
 const tick=()=>{
  const left=180-Math.floor((Date.now()-started)/1000)
  if($('clock'))$('clock').textContent=left>0?'剩余　'+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'时间到，可继续'
 }
 tick();timer=setInterval(tick,1000)
}
function wipe(){
 observerCleanup?.();observerCleanup=null
 document.body.classList.remove('reading');info();active++;clearInterval(timer);lines=['','',''];draft='';pending=null;theme=step=0
 document.querySelectorAll('textarea,input').forEach(el=>{el.value='';el.defaultValue=''})
 window.getSelection()?.removeAllRanges()
 document.querySelector('dialog')?.remove();main.replaceChildren();nav.replaceChildren();nfcController?.abort()
}
function reset(){wipe();started=Date.now();shell();chat()}
const pickTheme=s=>/晚霞|夕阳|日落/.test(s)?0:/月光|月亮|星空|夜|晚/.test(s)?2:/山|树|森|花|草/.test(s)?1:0
const progress=n=>'<ol class="progress" aria-label="写信进度">'+['聊几句','逐句核对','确认封存','备份试读'].map((t,i)=>'<li '+(i===n?'aria-current="step"':i<n?'class="done"':'')+'><b>'+(i<n?'✓':i+1)+'</b>'+t+'</li>').join('')+'</ol>'
const title='给 '+(year+10)+' 年的我：',signature=today+' 的我'
function chat(){
 const [question,hint]=cue()
 main.innerHTML=progress(0)+`<div class="split">
 <div class="grid">
 <div><h1>写给 <em>${year+10}</em> 年的我</h1><p>从一句原话开始，三分钟写好一封私密信。</p></div>
 <section class="compose">
 <div class="eyebrow">第 ${step+1} / 3 问　·　${['此刻','未来','留给自己'][step]}</div>
 <h2><label for="line">${question}</label></h2><p class="writingCue">${hint}</p>
 <textarea aria-label="你的原话" autocomplete="off" spellcheck="false" maxlength="1200" id="line" rows="4" placeholder="从一件小事写起…"></textarea>
 <div class="row between"><small id="length"></small><small>可跳过，也可一句成稿</small></div>
 <div class="row actions"><button id="next">${step===2?'整理成信':'继续 →'}</button>${step<2?'<button id="finish" class="soft">提前成稿</button>':''}${step?'<button id="prev" class="plain">上一问</button>':''}</div>
 </section>
 <small>无需注册。确认前仅留在本页，刷新会丢失。计时结束仍可继续。</small>
 </div>
 <section class="postcard"><div class="stamp">MARK印　 /　${year} → ${year+10}<span>信笺预览</span></div><div id="landscape">${picture(theme)}</div><h2>${title}</h2><div id="echo" tabindex="0"></div><p class="signed">${signature}</p></section></div>`
 topOfPage()
 $('line').value=lines[step]
 function updateEcho(){
  const copy=lines.slice();copy[step]=$('line').value
  $('length').textContent=$('line').value.length+' / 1200'
  $('echo').textContent=copy.filter(x=>x.trim()).join('\n\n')||'你的第一句话，会从这里开始。'
  const t=pickTheme(copy.join(''))
  if(theme!==t){theme=t;$('landscape').innerHTML=picture(theme)}
 }
 $('line').oninput=updateEcho;updateEcho()
 const go=d=>{
  lines[step]=$('line').value
  if(d<3){step=d;chat();return}
  if(!lines.join('').trim())return fieldErrors({line:'请先写下一句原话，再整理成信。'})
  draft=[title,...lines.filter(v=>v.trim()),signature].join('\n\n')
  theme=pickTheme(lines.join(''))
  edit()
 }
 bind('next',()=>go(step+1));if(step)bind('prev',()=>go(step-1));if(step<2)bind('finish',()=>go(3))
}
// Align whole sentences in order. Repeated answers consume separate matches.
// Keep source offsets so a correction never rewrites the rest of the draft.
function sentences(text,offset=0){
 return Array.from(text.matchAll(/[^\n。！？!?]+[。！？!?]*[”’」』]*|[。！？!?]+/gu),m=>({text:m[0],start:m.index+offset,end:m.index+m[0].length+offset})).filter(x=>x.text.trim())
}
function compareLines(original,body){
 const a=original,b=body,m=a.length,n=b.length
 const matches=[]
 if(m*n<=500000){
  const lcs=Array.from({length:m+1},()=>new Uint16Array(n+1))
  for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)
   lcs[i][j]=a[i].text===b[j].text?1+lcs[i+1][j+1]:Math.max(lcs[i+1][j],lcs[i][j+1])
  for(let i=0,j=0;i<m&&j<n;){
   if(a[i].text===b[j].text)matches.push([i++,j++])
   else if(lcs[i+1][j]>=lcs[i][j+1])i++;else j++
  }
 }else{
  // Avoid a quadratic allocation for very fragmented input.
  for(let i=0;i<Math.min(m,n);i++)if(a[i].text===b[i].text)matches.push([i,i])
 }
 const rows=[]
 let i=0,j=0
 for(const [x,y] of [...matches,[m,n]]){
  while(i<x||j<y)rows.push({from:i<x?a[i++]:null,to:j<y?b[j++]:null,at:b[j]?.start})
  if(x<m)rows.push({from:a[i++],to:b[j++],same:true})
 }
 return rows
}
function bodyOf(s){
 const start=s.startsWith(title)?title.length:0
 const end=s.endsWith(signature)?s.length-signature.length:s.length
 return {start,end,text:s.slice(start,end)}
}
function edit(){
 main.innerHTML=progress(1)+`<div class="split">
 <section><div class="eyebrow">核对原话　 /　可直接改字</div><h1>这封信像你吗？</h1>
 <label for="draft">成稿</label><textarea id="draft" rows="9" maxlength="6500" spellcheck="false" autocomplete="off"></textarea>
 <div class="row actions"><button id="preview">预览信笺 →</button><button id="return" class="soft">重整原句</button></div>
 <div class="choose"><div id="art">${picture(theme)}</div><label>信笺配图<select id="theme">${themes.map((t,i)=>`<option value="${i}" ${theme===i?'selected':''}>${t}</option>`).join('')}</select></label></div><small>插画由 AI 辅助绘制</small></section>
 <section class="review"><h2>逐句对照</h2><div id="checkText" role="status"></div>
 <small>按中文句末标点或换行拆分。请留意“不”“也许”、数字和换行。</small><div id="rows" tabindex="0"></div></section></div>`
 topOfPage()
 const box=$('draft');box.value=draft
 const original=lines.flatMap((s,i)=>sentences(s).map(r=>({...r,part:i})))
 const compare=()=>{
  const body=bodyOf(box.value)
  const rows=compareLines(original,sentences(body.text,body.start))
  const same=rows.filter(r=>r.same).length
  const exact=box.value===[title,...lines.filter(v=>v.trim()),signature].join('\n\n')
  $('checkText').textContent='原句保留 '+same+' / '+original.length+' 句　·　'+(exact?'全文未改':'成稿有变动，请核对')
  $('rows').replaceChildren()
  rows.forEach(({from,to,at,same})=>{
   const el=document.createElement('div')
   el.className='line'+(same?'':' changed')
   el.innerHTML=`<div class="row between"><small>${from?'第 '+(from.part+1)+' 问':'补充'}　·　${same?'原句保留':!from?'新增':!to?'已删去':'已改写'}</small>${!same&&from?'<button class="restore plain">恢复原句</button>':''}</div>
   ${from?'<p>'+(same?'':'原话　')+esc(from.text)+'</p>':''}${!same&&to?'<p><b>成稿　</b>'+esc(to.text)+'</p>':''}`
   if(!same&&from)el.querySelector('button').onclick=()=>{
    const pos=to?.start??at??(body.start+body.text.trimEnd().length)
    const insert=to?from.text:at!==undefined?from.text+'\n':(body.text.trim()?'\n':'')+from.text
    if(box.value.length+insert.length-(to?to.end-to.start:0)>box.maxLength)return info('成稿过长，请先删减。')
    box.setRangeText(insert,pos,to?.end??pos,'select');box.focus();compare()
   }
   $('rows').append(el)
  })
 }
 box.oninput=compare;compare()
 $('theme').onchange=()=>{theme=+$('theme').value;$('art').innerHTML=picture(theme)}
 bind('return',()=>{if(confirm('重新整理将覆盖成稿的手动修改，继续吗？')){draft='';chat()}})
 bind('preview',()=>{draft=box.value;if(!bodyOf(draft).text.trim())return fieldErrors({draft:'请先填入信件正文，或从逐句对照里恢复原句。'});preview()})
}

const letter=(text,t)=>`<section class="stationery" style="max-width:720px;margin:auto;width:100%">${picture(t)}<p>${esc(text)}</p></section>`
async function cryptKey(password,salt){
 if(!window.crypto?.subtle)throw Error('请使用本机地址或可信 HTTPS 环境。')
 const root=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},root,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
function preview(){
 main.innerHTML=progress(2)+`<div class="split finalReview">${letter(draft,theme)}<section><small class="eyebrow">最后核对　 /　尚未保存</small><h2>给信加一把锁</h2><p>请用独有的长口令，与卡址或离线文件分开保管。忘记无法找回，拿到两者的人都能读信。</p>
 <label>长口令（至少 12 个字符）<input type="password" autocomplete="off" id="pass"></label><label>再输入一次<input type="password" autocomplete="off" id="again"></label>
 <label class="consent"><input type="checkbox" id="ok"> 我本人已核对文字及配图，同意加密保存。</label><p id="saving" role="status"></p><div class="row"><button id="save">确认私密保存</button><button class="soft" id="edit">再改一改</button></div>
 <small class="tip">仅发送密文和必要参数。没有公开入口，不承诺十年托管。</small></section></div>`
 topOfPage()
 const paper=main.querySelector('.stationery p')
 paper.tabIndex=0
 const more=document.createElement('button')
 more.type='button';more.className='plain';more.id='more'
 paper.after(more)
 const fits=()=>{
  more.hidden=!paper.classList.contains('expanded')&&paper.scrollHeight<=paper.clientHeight+1
  more.textContent=paper.classList.contains('expanded')?'收起长信':'下方还有正文，展开全文 ↓'
  more.setAttribute('aria-expanded',String(paper.classList.contains('expanded')))
 }
 more.onclick=()=>{paper.classList.toggle('expanded');fits()}
 fits()
 const observer=window.ResizeObserver?new ResizeObserver(fits):{observe(){},disconnect(){}}
 observer.observe(paper)
 const detach=()=>observer.disconnect()
 observerCleanup=detach
 bind('edit',()=>{detach();observerCleanup=null;$('pass').value=$('again').value='';edit()})
 bind('save',async()=>{
  const ticket=active,controls=['find','cancel','edit','pass','again','ok'].map($)
  if(fieldErrors(saveErrors()))return
  if(!window.crypto?.subtle){
   $('saving').textContent=cryptoHelp+' 本页尚未保存，请先保留原话。'
   $('saving').scrollIntoView({block:'center'})
   return
  }
  controls.forEach(el=>el.disabled=true)
  try{
   $('saving').textContent='正在本机加密，请保留当前页面…'
   const salt=rnd(16),iv=rnd(12),id=hex(rnd(16)),proof=hex(rnd(32))
   const key=await cryptKey($('pass').value,salt)
   if(ticket!==active)return
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encode(id)},key,encode(JSON.stringify({draft,theme,proof})))
   const verifier=hex(await crypto.subtle.digest('SHA-256',encode(proof)))
   if(ticket!==active)return
   wipe()
   pending={card:id,salt:base64(salt),iv:base64(iv),cipher:base64(cipher),confirm:true,verifier}
   waitForSave()
  }catch{
   if(ticket!==active)return
   $('saving').textContent='本机加密未完成。请使用新版浏览器和本机地址或可信 HTTPS。'
   controls.forEach(el=>el.disabled=false)
  }
 })
}
function bindBackup(envelope){
 bind('offline',()=>{
  download(privateFile(envelope),'text/html;charset=utf-8','Mark印-加密信笺.html')
  $('offlineState').textContent='请检查下载列表。用浏览器打开本人保存的 HTML，断网试读，再与口令分开保管。'
 })
}
const backup='<button class="soft" id="offline">下载加密离线信笺</button><p id="offlineState" role="status"></p>'
function waitForSave(){
 const ticket=active
 main.innerHTML=`<section class="locked"><small class="eyebrow">本机加密完成　 /　等待回执</small><h2>正文和口令已清空</h2>
 <p id="saving" role="status"></p><div class="row"><button id="save">用同一卡号重试保存</button>${backup}</div>
 <small>可先下载独立副本。关闭或刷新页面会失去本次重试机会。</small>
 <button class="plain" id="leave">放弃重试并清空</button></section>`
 topOfPage();bindBackup(pending)
 bind('leave',()=>{if(confirm('清空本页将丢失重试地址。若服务已写入，清空不会删除已有密文。请确认已保管离线副本。'))reset()})
 bind('save',async()=>{
  $('leave').disabled=true
  $('saving').textContent='正在等待保存回执，请保留本页…'
  try{
   const result=await api('save',pending)
   if(ticket!==active)return
   if(result.card!==pending.card)throw Error('回执无法核对，请重试。')
   const envelope=pending
   history.replaceState(null,'','/?card='+result.card)
   card=result.card
   wipe();saved(card,envelope)
  }catch(e){
   if(ticket!==active)return
   $('saving').textContent='尚未确认保存成功。恢复连接后用同一卡号重试，无需再输口令。'
   $('leave').disabled=false
   throw e
  }
 })
 $('save').click()
}

function ndef(href){
 let u=encode(href)
 if(u.length>254)throw Error('地址过长，短记录最大 254 字节。')
 return Uint8Array.of(0xd1,1,u.length+1,0x55,0,...u)
}

// 离线副本只装入加密封套和阅读器。下载不包含原文或口令。
function offlineReader(){
 const get=id=>document.getElementById(id)
 let generation=0,idle
 const touch=()=>{clearTimeout(idle);if(!get('read').hidden||get('password').value)idle=setTimeout(seal,120000)}
 const seal=()=>{
  generation++;clearTimeout(idle);window.getSelection()?.removeAllRanges()
  get('prompt').querySelector('button').disabled=false;get('password').disabled=false
  get('password').removeAttribute('aria-invalid');get('password').value='';get('read').replaceChildren()
  get('read').hidden=true;get('prompt').hidden=false;get('message').textContent=''
 }
 get('password').oninput=()=>{get('message').textContent='';get('password').removeAttribute('aria-invalid')}
 get('close').onclick=seal
 document.addEventListener('keydown',e=>{if(e.key==='Escape')seal()})
 for(const event of ['input','pointerdown','keydown','scroll'])document.addEventListener(event,touch)
 window.addEventListener('pageshow',e=>{if(e.persisted)seal()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)seal()})
 window.addEventListener('pagehide',seal)
 get('prompt').onsubmit=async e=>{
  e.preventDefault()
  if(get('password').disabled||document.hidden)return
  get('prompt').querySelector('button').disabled=true;get('password').disabled=true
  const ticket=++generation,pass=get('password').value;get('password').value=''
  get('message').textContent='正在本机解锁…'
  try{
   if(!window.crypto?.subtle)throw Error()
   const key=await cryptKey(pass,binary(envelope.salt))
   const value=JSON.parse(decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:binary(envelope.iv),additionalData:encode(envelope.card)},key,binary(envelope.cipher))))
   if(ticket!==generation)return
   const art=document.createElement('div'),txt=document.createElement('p')
   art.innerHTML=picture(value.theme);txt.textContent=value.draft
   get('read').replaceChildren(art,txt);get('read').hidden=false;get('prompt').hidden=true
   get('message').textContent='已在本机打开。切到后台或 2 分钟无操作会锁定。';get('close').focus({preventScroll:true});touch();window.scrollTo(0,0)
  }catch{
   if(ticket!==generation)return
   get('password').setAttribute('aria-invalid','true');get('message').textContent=window.crypto?.subtle?'无法解锁。请核对口令和文件，再试一次。':'请用支持本机加密的浏览器直接打开本人下载的 HTML。'
   get('password').disabled=false;get('prompt').querySelector('button').disabled=false;get('password').focus()
  }
 }
}
function privateFile({card,salt,iv,cipher}){
 const envelope={card,salt,iv,cipher}
 const script=[
  'const envelope='+JSON.stringify(envelope).replaceAll('<','\\u003c'),
  'const themes='+JSON.stringify(themes),
  'const binary='+binary.toString(),
  'const encode='+encode.toString()+',decode='+decode.toString(),
  picture.toString(),cryptKey.toString(),'('+offlineReader.toString()+')()'
 ].join(';\n')
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>Mark印 · 私密信笺</title>'+
 '<style>body{max-width:680px;margin:6vh auto;padding:20px;background:#f6f0df;color:#392e25;font:17px/1.8 "Microsoft YaHei",sans-serif}h1{font:700 32px/1.5 SimSun,serif}form,section{padding:20px;border-radius:18px;background:#fffdf8}p{white-space:pre-wrap;overflow-wrap:anywhere}button,input{font:inherit;max-width:100%;box-sizing:border-box;border:1px solid #8b4c38;border-radius:9px;padding:10px 18px}input{width:100%;margin:8px 0}button{background:#873e2b;color:white;cursor:pointer}main:has(section[hidden]) #close{display:none}#close{position:sticky;top:8px;display:block;margin:0 0 8px auto;font-size:15px;padding:6px 12px}svg{width:100%}h1{font-size:clamp(22px,5vw,32px)}body{margin:2vh auto}#message{clear:both}form{clear:both}button{min-height:46px}:focus-visible{outline:3px solid #367d94;outline-offset:3px}[aria-invalid=true]{border:2px solid #bd482c}#message{font-size:16px}@media screen and (prefers-color-scheme:dark){:root{color-scheme:dark}body{color:#ffefdc;background:#181a19}form,section{background:#252927}input{color:#fff5e9;background:#161817;border-color:#a6937b}button{color:#31190c;background:#ffaf8a}#message{color:#ffbc9e}[aria-invalid=true]{border-color:#ffae92}:focus-visible{outline-color:#8ce1cc}}@media print{body{display:none}}</style>'+
 '<main><small>MARK印　/　加密离线副本</small><h1>一封写给未来的信</h1><form id="prompt"><label>用封存时的口令打开<input id="password" aria-describedby="message" type="password" autocomplete="off" required></label><button>在本机读信</button></form><p role="status" id="message"></p><button id="close">立即锁定</button><section id="read" hidden></section><small>此文件无需网络。请只打开本人保存的副本。请与口令分开保管，遗忘口令无法恢复。</small></main><script>'+script+'</script></html>'
}
function cue(){
 const line=lines[0]||''
 if(step===0)return ['今天最想记住的，是什么？','想想今天的一个小场景。你在哪里，身边有什么声音？']
 if(step===1){
  if(!line.trim())return ['十年后，最想问自己什么？','一句问题也能写成一封信。']
  if(/也许|不确定|犹豫|还没想好|不知道|可能/.test(line))return ['哪一点还没想好？','可以把不确定也写进去，不用现在给出答案。']
  if(/不想|不要|不愿|不会再/.test(line))return ['你想让未来的自己记得什么原因？','不必改变主意，写下此刻的感受就好。']
  if(/跑|游泳|骑行|爬山|球场/.test(line))return ['这次运动，你想记得哪一刻？','写一个细节，或问问十年后的自己。']
  if(/家人|朋友|爸|妈|爷爷|奶奶|同学|我们/.test(line))return ['关于这个人，你还想记住什么？','可以是一句当时听到的话，也可以只写一个动作。']
  if(/工作|毕业|大学|考试|面试/.test(line))return ['十年后，你想怎样看待今天的选择？','写下你在意的事，也可以留下还没有答案的问题。']
  if(/江|海|河/.test(line))return ['再来水边时，希望那时的自己怎样？','可以从眼前的风景说起，写一个想问未来的问题。']
  return ['十年后，你想问自己什么？','现在还没想明白的问题，也值得保留。']
 }
 if(/也许|可能|还没|不确定/.test(lines[1]))return ['想留给未来的自己一个问题吗？','保留这份犹豫也可以，不需要许下承诺。']
 return ['哪句话想原样留给自己？','可以只写几个字。没有想补充的，直接整理成信。']
}


function saved(id,envelope){
 const uri=location.origin+'/?card='+id
 let ready=location.protocol==='https:'&& !/^(?:127\.|localhost|\[::1\])/.test(location.hostname)
 main.innerHTML=progress(3)+`<div class="split"><div class="cover"><span class="tag">已收到回执　·　已锁定</span><h1>信已封好</h1>
 <p>先下载副本，再断网试读。换设备时可自行转移这个文件，用浏览器打开，输入原口令。</p>
 ${backup}<a class="btn hot" id="link" href="${esc(uri)}">打开锁页 →</a>
 <small>本人在线解锁后，可主动标记试读成功，另一个已解锁的窗口可查看回执。无需账号和实体卡。</small></div>
 <section><h2>保存你的卡址</h2><details class="privateUri"><summary>查看私密卡址</summary><p class="note" id="uri">${esc(uri)}</p></details>
 <div class="row"><button id="copy">复制卡址</button><button id="record" class="soft">下载 NDEF 记录</button></div><p id="copyStatus" role="status"></p>
 <p>${ready?'请先确认此域名长期可用，并用手机打开验证。':'当前卡址仅供本机使用。换设备请自行转移加密离线信笺。'}</p>
 <small>请将口令与副本、卡址分开保存。本站不承诺十年托管。</small>
 <details id="checkRecord"><summary>核对下载的 NDEF 文件</summary>
 <small>选择本页下载的 .ndef，仅在本机比对文件中的卡址。无需实体卡。</small>
 <input id="inspect" type="file" accept=".ndef" aria-label="选择 NDEF 文件"><p id="checked" role="status"></p></details>
 <p class="availability" id="nfcHint"></p><details><summary>可选 · 如何写入 NFC 空卡</summary><p>下载记录仅供核对格式。实体卡须使用长期 HTTPS 地址和获授权的空卡。浏览器不支持写卡时，可用手机 NFC 工具写入同一网址，再贴卡核对。</p>
 <div id="device"><label><input type="checkbox" id="blank"> 我确认这是获准使用的空白卡</label>
 <div class="row"><button id="write" ${ready&&window.NDEFReader?'':'disabled'}>写入空白卡</button><button id="verify" class="soft" ${ready&&window.NDEFReader?'':'disabled'}>读回比对</button></div><p id="nstatus" role="status">尚未写卡</p></div></details></section></div>`
 topOfPage()
 nav.innerHTML='<button id="home" class="plain">写一封新信</button>'
 bind('home',()=>{if(confirm('请先保管卡址或加密副本。离开后首页没有信件列表，继续吗？'))home()})
 if(!ready||!window.NDEFReader){
  $('device').hidden=true
  $('nfcHint').textContent=(!ready?'本机地址无法用于手机写卡。':'该浏览器不支持 NFC。')+'无需实体卡，可直接打开锁页或用加密副本离线读信。'
 }
 bindBackup(envelope)
 bind('copy',async()=>{
  try{await navigator.clipboard.writeText(uri);$('copyStatus').textContent='卡址已复制。请存到本人可访问的位置。'}
  catch{if(!$('uri'))return;$('uri').closest('details').open=true;const sel=window.getSelection();sel.removeAllRanges();const r=document.createRange();r.selectNodeContents($('uri'));sel.addRange(r);$('copyStatus').textContent='已选中卡址，请手动复制。'}
 })
 bind('record',()=>{
  download(ndef(uri),'application/octet-stream','Mark.ndef')
  $('copyStatus').textContent='已请求下载，请核对下方文件。下载不会写入实体卡。'
  $('checkRecord').open=true
 })
 $('inspect').onclick=e=>{e.target.value='';$('checked').textContent=''}
 $('inspect').onchange=async e=>{
  const file=e.target.files[0],status=$('checked')
  if(!file){status.textContent='';return}
  try{
   const expected=ndef(uri)
   if(file.size!==expected.length)throw Error()
   const bytes=new Uint8Array(await file.arrayBuffer())
   if(!expected.every((b,i)=>bytes[i]===b))throw Error()
   if(e.target.files[0]!==file)return
   status.textContent='记录与本页卡址一致，共 '+bytes.length+' 字节。仅核对了文件，未写实体卡。'
  }catch{if(e.target.files[0]===file)status.textContent='文件格式或卡址不符，请重新选择本页下载的记录。'}
 }
 const reader=async write=>{
 if(write&&!$('blank').checked)return fieldErrors({blank:'请确认已获使用许可并核对是空卡。'})
 const n=new NDEFReader()
 nfcController?.abort();nfcController=new AbortController()
 const controller=nfcController,signal=controller.signal
 $('nstatus').textContent='请靠近已授权的空卡，等待设备响应…'
 if(write){await n.write({records:[{recordType:'url',data:uri}]},{overwrite:false,signal});if(signal.aborted)return;$('nstatus').textContent='设备报告写入完成，请移开再读回。'}
 else{n.onreading=e=>{if(signal.aborted)return;const r=e.message.records;$('nstatus').textContent=r.length===1&&r[0].recordType==='url'&&decode(r[0].data)===uri?'已读回相同地址':'卡内记录与本页不符';controller.abort()};await n.scan({signal})}
 }
 const useCard=async write=>{
  try{await reader(write)}catch(e){
   if(!$('nstatus')||e.name==='AbortError')return
   $('nstatus').textContent=e.name==='NotAllowedError'?'没有 NFC 操作权限。请在浏览器允许后重试，或用离线副本。':'设备操作未完成。请检查 NFC 开关和空卡，再试一次或改用离线副本。'
  }
 }
 bind('write',()=>useCard(true));bind('verify',()=>useCard(false))
}
let idle
function touch(){
 clearTimeout(idle)
 if(card&&($('lock')||$('pass')?.value))idle=setTimeout(lock,120000)
}
for(const event of ['input','pointerdown','keydown','scroll'])document.addEventListener(event,touch)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&card)lock()})
function openLetter(value,envelope){
 const token=active
 main.innerHTML=letter(value.draft,value.theme)+`<section class="tools"><h2>保管这封信</h2>${backup}
 ${imported?'<small>离线试读只在此设备完成，不更新在线回执。</small>':value.proof?'<div class="receipt"><h3>仅本人可见的试读回执</h3><p id="status" role="status">可查看是否已试读。只有你点确认，才会更新状态。</p><div class="row"><button id="ack">确认已试读</button><button id="refresh" class="soft">查看回执</button></div></div>':'<small>早期信笺没有试读回执，可正常阅读与备份。</small>'}</section>`
 nav.innerHTML='<small>切到后台或 2 分钟无操作会锁定</small><button id="lock">立即锁定</button>'
 document.body.classList.add('reading')
 bind('lock',lock);bindBackup(envelope);topOfPage();touch()
 if(imported||!value.proof)return
 const receipt=async op=>{
  $('ack').disabled=$('refresh').disabled=true
  $('status').textContent='正在核对…'
  try{
   const result=await api(op,{card,proof:value.proof})
   if(token!==active)return
   $('status').textContent=result.checked?'已确认试读成功。回执只记录本信已试读。':'尚未收到试读确认。另一端确认后，可再次查看。'
   $('ack').hidden=result.checked
  }catch{
   if(token===active)$('status').textContent='回执未能核对，信件仍可阅读。恢复网络后请再次查看。'
  }finally{
   if(token===active)$('ack').disabled=$('refresh').disabled=false
  }
 }
 bind('ack',()=>receipt('ack'));bind('refresh',()=>receipt('receipt'))
}
function lock(){
 clearTimeout(idle);wipe()
 nav.innerHTML='<button class="plain" id="home">返回写信</button>'
 bind('home',home)
 main.innerHTML=`<section class="locked"><small class="eyebrow">MARK印　 /　${imported?"本机离线副本":"私密卡片"}</small><h1>一封锁住的信</h1>
 <p>输入封存时的口令，在本机读信。忘记口令无法找回。</p>
 <label>本人解锁口令<input id="pass" type="password" autocomplete="off"></label>
 <p role="status" id="unlocking"></p>
 <div class="row"><button id="unlock">在本机解锁</button><button id="againCard" ${imported?"hidden":""} class="soft">卡址与加密副本</button></div>
 <small class="tip">切到后台、刷新或 2 分钟无操作会锁定。${imported?"本页不会上传文件，刷新后请重新选择。":"断网时请直接打开之前下载的加密 HTML 文件。"}</small></section>`
 topOfPage()
 $('pass').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('unlock').click()}}
 bind('againCard',async()=>{
  const ticket=active
  $('pass').value='';$('unlock').disabled=true
  try{
   const envelope=await api('read',{card})
   if(ticket===active&&envelope.card===card){wipe();saved(card,envelope)}
  }finally{if(ticket===active)$('unlock').disabled=false}
 })
 bind('unlock',async()=>{
  if(!$('pass').value)return fieldErrors({pass:'请输入本人封存时使用的口令。'})
  if(!window.crypto?.subtle){$('pass').value='';return fieldErrors({pass:cryptoHelp})}
  const token=active,pass=$('pass').value
  $('pass').value='';$('pass').disabled=$('againCard').disabled=true
  $('unlocking').textContent='正在读取密文并在本机解锁…'
  try{
   const b=imported||await api('read',{card})
   if(token!==active||document.hidden)return
   let value
   try{
    const key=await cryptKey(pass,binary(b.salt))
    if(token!==active)return
    value=JSON.parse(decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:binary(b.iv),additionalData:encode(card)},key,binary(b.cipher))))
    if(b.card!==card||typeof value.draft!=='string'||!Number.isInteger(value.theme)||!themes[value.theme])throw Error()
   }catch{throw Error('口令有误或信笺无法打开。请核对大小写、空格及所选信笺，再试一次。')}
   if(token!==active||document.hidden)return
   openLetter(value,b)
  }catch(e){
   if(token!==active||!$('unlocking'))return
   $('pass').disabled=$('againCard').disabled=false
   $('unlocking').textContent=''
   const message=/^(口令有误|连接中断|查不到|本机服务)/.test(e.message)?e.message:'未能打开，请核对卡址或用离线副本重试。'
   fieldErrors({pass:message})
  }
 })
}
window.addEventListener('pagehide',wipe)
window.addEventListener('pageshow',e=>{if(e.persisted)card?lock():reset()})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return
 if(card)lock()
 else if($('again')&&!$('pass').disabled){
  $('pass').value=$('again').value='';$('ok').checked=false
  for(const id of ['pass','again','ok'])clearError($(id))
  $('saving').textContent='为保护隐私，已清空口令。请重新输入并确认。'
 }
})
if(card!==null&&!/^[a-f0-9]{32}$/.test(card)){card=null;main.innerHTML='<section class="locked"><h1>卡址不完整</h1><p>请重新打开本人保存的完整链接，或从首页选择离线信笺。</p><a class="btn" href="/">返回首页</a></section>'}
else if(card)lock();else reset()
