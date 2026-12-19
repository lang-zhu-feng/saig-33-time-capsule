'use strict'
const $=id=>document.getElementById(id), main=$('main'), nav=$('nav')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const info=(text='')=>{$('msg').textContent=text}
const userError=message=>Object.assign(Error(message),{publicMessage:message})
const api=async(op,body={})=>{
 let res,json
 try{
  res=await fetch('/api',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,op}),signal:AbortSignal.timeout(12000)})
  json=await res.json()
 }catch{throw userError('连接中断，请检查本机服务。恢复后可重试，或用已下载的加密副本断网读信。')}
 if(!res.ok)throw userError(json.error||'请求未完成，请重试。')
 return json
}
const bind=(id,fn)=>{$(id).onclick=async e=>{
 const el=e.currentTarget
 el.disabled=true
 try{info();await fn(e)}catch(e){if(el.isConnected)info(e.publicMessage||'操作未完成，请检查输入或设备权限后重试。')}finally{el.disabled=false}
}}
const download=(data,type,name)=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
window.addEventListener('unhandledrejection',()=>info('操作未完成，请重试。'))
