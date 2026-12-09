
import { json, uidOf, authed } from "../_lib/auth.js";
const MAX=600;
const str=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
export async function onRequest({request,env}) {
  const db=env.DB;
  if(!db)return json({error:"데이터베이스 연결이 설정되지 않았어요."},500);
  if(request.method==="GET"){
    const {results=[]}=await db.prepare("SELECT id,item,x,y,nick,uid,msg,created_at AS at FROM decorations ORDER BY created_at DESC LIMIT ?").bind(MAX).all();
    return json({decos:results});
  }
  const a=await authed(request,db);
  if(!a)return json({error:"로그인이 필요해요."},401);
  let body;try{body=await request.json()}catch{return json({error:"잘못된 요청이에요."},400)}
  if(request.method==="POST"){
    const item=str(body.item,24),msg=str(body.msg,200),x=Number(body.x),y=Number(body.y),isLetter=item.startsWith("o5|");
    if(!/^o[0-7]\|\d{1,2}-\d{1,2}$/.test(item)||!(x>=0&&x<=100)||!(y>=0&&y<=100)||(isLetter&&!msg))
      return json({error:"잘못된 장식이에요."},400);
    const count=await db.prepare("SELECT COUNT(*) AS n FROM decorations").first();
    if(count.n>=MAX)return json({error:"트리가 가득 찼어요."},409);
    const uid=uidOf(a.nick);
    const exists=await db.prepare("SELECT id FROM decorations WHERE uid=? AND item=?").bind(uid,item).first();
    if(exists)return json({error:"이미 달린 장식이에요."},409);
    const id=Date.now().toString(36)+Array.from(crypto.getRandomValues(new Uint8Array(6))).map(x=>x.toString(36).padStart(2,"0")).join("").slice(0,8);
    await db.prepare("INSERT INTO decorations (id,item,x,y,nick,uid,msg,created_at) VALUES (?,?,?,?,?,?,?,?)")
      .bind(id,item,x,y,a.nick,uid,isLetter?msg:"",Date.now()).run();
    return json({ok:true,id});
  }
  if(request.method==="DELETE"){
    const id=str(body.id,40);
    if(!/^[a-z0-9]+$/.test(id))return json({error:"잘못된 요청이에요."},400);
    const d=await db.prepare("SELECT uid FROM decorations WHERE id=?").bind(id).first();
    if(!d)return json({ok:true});
    if(d.uid!==uidOf(a.nick))return json({error:"내가 단 장식만 뗄 수 있어요."},403);
    await db.prepare("DELETE FROM decorations WHERE id=?").bind(id).run();
    return json({ok:true});
  }
  return json({error:"지원하지 않는 요청이에요."},405);
}
