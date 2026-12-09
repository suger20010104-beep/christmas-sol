
const encoder = new TextEncoder();
export const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" }
});
export const clean = n => typeof n === "string" ? n.trim().normalize("NFC").slice(0,12) : "";
export const uidOf = n => clean(n).toLowerCase();
export const keyOf = n => uidOf(n);
const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const fromHex = s => new Uint8Array((s.match(/.{2}/g)||[]).map(x=>parseInt(x,16)));
const randomHex = n => { const b=new Uint8Array(n); crypto.getRandomValues(b); return hex(b); };
export async function hashPw(pw, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",salt:fromHex(salt),iterations:100000,hash:"SHA-256"},key,256);
  return hex(bits);
}
export function same(a,b) {
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;
  let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0;
}
export async function newSession(db,nick) {
  const token=randomHex(32);
  await db.prepare("INSERT INTO sessions (token,nick,created_at) VALUES (?,?,?)").bind(token,nick,Date.now()).run();
  return token;
}
export async function authed(req,db) {
  const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get("authorization")||"");
  if(!m)return null;
  const s=await db.prepare("SELECT nick,created_at FROM sessions WHERE token=?").bind(m[1]).first();
  if(!s)return null;
  if(Date.now()-s.created_at>60*24*3600*1000){await db.prepare("DELETE FROM sessions WHERE token=?").bind(m[1]).run();return null;}
  return {nick:s.nick,token:m[1]};
}
export const num=(v,max)=>Number.isFinite(+v)?Math.max(0,Math.min(max,Math.floor(+v))):0;
export function sanitize(p) {
  const out={opened:{},draws:{},tw:{floor:0,done:false,result:0},sq:{q:-1,done:false}};
  for(const d of ["20","21","22","23","24","25"]){
    if(p.opened&&p.opened[d])out.opened[d]=num(p.opened[d],2)||1;
    const a=p.draws&&p.draws[d];
    if(Array.isArray(a))out.draws[d]=a.filter(x=>typeof x==="string"&&/^o[0-7]$/.test(x)).slice(0,6);
  }
  if(p.tw)out.tw={floor:num(p.tw.floor,5),done:!!p.tw.done,result:num(p.tw.result,6)};
  if(p.sq){const q=Number.isFinite(+p.sq.q)?Math.max(-1,Math.min(2,Math.floor(+p.sq.q))):-1;out.sq={q,done:!!p.sq.done};}
  return out;
}
