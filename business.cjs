'use strict'
const {createHash}=require('node:crypto')
function business({db,run,one,check}){
 db.exec(`
  CREATE TABLE IF NOT EXISTS cards(card TEXT PRIMARY KEY,version INTEGER,salt TEXT,iv TEXT,cipher TEXT);
  CREATE TABLE IF NOT EXISTS read_receipts(
   card TEXT PRIMARY KEY REFERENCES cards(card),
   verifier TEXT NOT NULL,
   checked INTEGER NOT NULL DEFAULT 0 CHECK(checked IN (0,1))
  );
 `)
 return b=>{
  check(hex(b?.card,32),'卡址不完整，请重新打开本人保存的卡址。')
  if(b.op==='receipt'||b.op==='ack'){
   // Only the random per-letter capability inside the encrypted letter can access this single bit.
   check(hex(b.proof,64),'请先解锁本信。')
   const hash=createHash('sha256').update(b.proof).digest('hex')
   const receipt=one('SELECT checked FROM read_receipts WHERE card=? AND verifier=?',b.card,hash)
   check(receipt,'请先解锁本信。')
   if(b.op==='ack'&&!receipt.checked)run('UPDATE read_receipts SET checked=1 WHERE card=?',b.card)
   return {checked:b.op==='ack'||!!receipt.checked}
  }
  const row=one('SELECT card,version,salt,iv,cipher FROM cards WHERE card=?',b.card)
  if(b.op==='read'){check(row,'查不到这张卡，请检查网址和服务备份。');return row}
  validateSave(b,check)
  if(row){
   const old=one('SELECT verifier FROM read_receipts WHERE card=?',b.card)
   check(row.cipher===b.cipher&&row.salt===b.salt&&row.iv===b.iv&&old?.verifier===b.verifier,'卡号冲突，请重新保存')
  }else{
   run('INSERT INTO cards VALUES(?,1,?,?,?)',b.card,b.salt,b.iv,b.cipher)
   if(b.verifier)run('INSERT INTO read_receipts(card,verifier) VALUES(?,?)',b.card,b.verifier)
  }
  return {card:b.card}
 }
}

 const hex=(v,len)=>typeof v==='string'&&v.length===len&&/^[0-9a-f]+$/.test(v)
 const valid=(v,min,max=min)=>typeof v==='string'&&Buffer.from(v,'base64').toString('base64')===v&&Buffer.from(v,'base64').length>=min&&Buffer.from(v,'base64').length<=max
function validateSave(b,check){
  check(hex(b?.card,32),'卡址不完整，请重新打开本人保存的卡址。')
  check(b.op==='save'&&b.confirm===true,'请先由本人确认')
  check(valid(b.salt,16)&&valid(b.iv,12)&&valid(b.cipher,30,36000),'无法保存这份信笺，请检查副本或重新封存。')
  check(b.verifier===undefined||hex(b.verifier,64),'无法保存试读设置，请重新封存。')
  check(Object.keys(b).every(k=>['op','card','confirm','salt','iv','cipher','verifier'].includes(k)),'保存内容格式不正确，请使用本页重新封存。')
}
module.exports={business,validateSave}
