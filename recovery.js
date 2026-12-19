'use strict'
// 只把本人选中的 HTML 当作文本。只提取加密数据，不执行脚本、不上传。
let imported=null
const cryptoHelp='此浏览器无法安全处理信件。请用最新版 Edge 或 Chrome 在本机地址打开，或使用可信 HTTPS。'
function clearError(el){
 if(!el)return
 $(el.id+'Error')?.remove()
 el.removeAttribute('aria-invalid')
 el.removeAttribute('aria-errormessage')
}
function fieldErrors(fields,focus=true){
 let first
 for(const [id,message] of Object.entries(fields)){
  const el=$(id)
  if(!el)continue
  clearError(el)
  if(!message)continue
  const label=document.createElement('small')
  label.id=id+'Error';label.className='issue';label.setAttribute('role','alert')
  label.textContent=message
  el.setAttribute('aria-invalid','true');el.setAttribute('aria-errormessage',label.id)
  ;(el.closest('label')||el).after(label)
  first??=el
 }
 if(first&&focus){
  first.focus({preventScroll:true});first.scrollIntoView({block:'center'})
 }
 return !!first
}
function saveErrors(){
 const a=$('pass').value,b=$('again').value
 return {
  pass:Array.from(a.trim()).length<12?'请设置至少 12 个字符的口令，首尾空格不计入长度。':'',
  again:!b?'请再输入一次相同的长口令。':a!==b?'两次口令不一致，请核对大小写和空格。':'',
  ok:$('ok').checked?'':'请勾选本人确认。仍需修改可点「再改一改」。'
 }
}
document.addEventListener('input',e=>{
 const el=e.target
 if($('ok')&&['pass','again','ok'].includes(el.id)){
  const issues=saveErrors()
  for(const id in issues)if($(id).hasAttribute('aria-invalid'))fieldErrors({[id]:issues[id]},false)
 }else clearError(el)
})
async function readEnvelope(file){
 if(!file||file.size>128*1024)throw Error()
 const text=await file.text()
 const raw=text.match(/const envelope=(\{[^\r\n]*?\});\r?\n/)
 if(!raw)throw Error()
 const {card,salt,iv,cipher}=JSON.parse(raw[1])
 const valid=(v,min,max=min)=>typeof v==='string'&&atob(v).length>=min&&atob(v).length<=max&&btoa(atob(v))===v
 if(typeof card!=='string'||!/^[a-f0-9]{32}$/.test(card)||!valid(salt,16)||!valid(iv,12)||!valid(cipher,30,36000))throw Error()
 return {card,salt,iv,cipher}
}
function findLetter(){
 const box=document.createElement('dialog')
 box.setAttribute('aria-labelledby','findTitle')
 box.innerHTML='<div class="row between"><h2 id="findTitle">打开已有信笺</h2><button id="closeFind" class="plain">关闭</button></div>'+
 '<p>无需注册。选一种方式找回信件，再用封存时的口令解锁。</p>'+
 '<label for="address">粘贴本服务的完整卡址</label><input id="address" type="password" autocomplete="off" placeholder="卡址仅在本机核对"><button id="goCard">打开锁页</button>'+
 '<div class="tip"><label for="localFile">或选择加密离线信笺</label><small>从本人保存的 HTML 读取，文件不上传。断网时也可以直接用浏览器打开原文件。</small><input id="localFile" type="file" accept=".html,text/html"></div>'
 document.body.append(box)
 box.onclose=()=>box.remove()
 box.showModal()
 $('closeFind').onclick=()=>box.close()
 const enter=(id,file=null)=>{
  if(hasDraft()&&!confirm('打开已有信笺将清空本页未保存的原话，继续吗？'))return
  box.close();box.remove()
  card=id;imported=file
  history.replaceState(null,'',file?'/':'/?card='+id)
  lock()
 }
 $('address').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('goCard').click()}
 bind('goCard',()=>{
  let id
  try{
   const u=new URL($('address').value.trim())
   if(u.origin===location.origin&&u.pathname==='/'&&/^\?card=[a-f0-9]{32}$/.test(u.search)&&!u.hash&&!u.username&&!u.password)id=u.searchParams.get('card')
  }catch{}
  if(!id)return fieldErrors({address:'请粘贴从本服务复制的完整卡址。换电脑或端口后，请选离线信笺。'})
  enter(id)
 })
 $('localFile').onchange=async e=>{
  const el=e.target,f=el.files[0]
  if(!f)return
  try{
   const data=await readEnvelope(f)
   if(box.open&&f===el.files[0])enter(data.card,data)
  }catch{
   if(box.open&&f===el.files[0]){
    el.value=''
    fieldErrors({localFile:'无法识别这个文件。请选择本人下载的 Mark印 加密 HTML，勿选 NDEF 或其他文件。'})
   }
  }
 }
}
function home(){
 imported=null;card=null;history.replaceState(null,'','/');reset()
}
