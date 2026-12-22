const OTP_TTL=300,MAX_ATTEMPTS=5;
const reply=(data,status,headers)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...(headers||{})}});
function cors(request,env){const origin=request.headers.get("Origin")||"";const allowed=(env.APP_ORIGIN||"").split(",").map(x=>x.trim()).filter(Boolean);if(!allowed.includes(origin))return null;return {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"}}
async function digest(value){const bytes=new TextEncoder().encode(value);const hash=await crypto.subtle.digest("SHA-256",bytes);return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function validEmail(v){return /^[^\s@]+@gmail\.com$/i.test(v)}
export default {async fetch(request,env){
 const headers=cors(request,env);if(!headers)return reply({error:"Origin not allowed"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,"Access-Control-Max-Age":"86400"}});
 if(request.method!=="POST")return reply({error:"Method not allowed"},405,headers);
 try{
  const body=await request.json(),action=String(body.action||""),purpose=String(body.purpose||"");
  if(!["register","login","admin"].includes(purpose))return reply({error:"Invalid purpose"},400,headers);
  const email=purpose==="admin"?String(env.ADMIN_EMAIL||"").toLowerCase():String(body.email||"").trim().toLowerCase();
  if(!validEmail(email))return reply({error:"Invalid Gmail"},400,headers);
  if(action==="send"){
   if(!env.OTP_KV||!env.RESEND_API_KEY||!env.MAIL_FROM||!env.OTP_PEPPER)return reply({error:"Backend is not configured"},503,headers);
   const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,"0"),codeHash=await digest(code+env.OTP_PEPPER),key="otp:"+purpose+":"+email;
   await env.OTP_KV.put(key,JSON.stringify({hash:codeHash,attempts:0,createdAt:Date.now()}),{expirationTtl:OTP_TTL});
   const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.MAIL_FROM,to:[email],subject:purpose==="admin"?"MCBOT Admin verification code":"MCBOT email verification code",html:"<div style='font-family:Arial,sans-serif;background:#0b160e;color:#eaf6e8;padding:28px;border-radius:16px'><h2 style='color:#a4ed78'>MCBOT COMMUNITY</h2><p>Your one-time verification code:</p><div style='font-size:32px;font-weight:800;letter-spacing:8px;color:#a4ed78'>"+code+"</div><p>This code expires in 5 minutes. A newer code immediately replaces it.</p></div>"})});
   if(!mail.ok){await env.OTP_KV.delete(key);return reply({error:"Email provider rejected the message"},502,headers)}
   return reply({ok:true,expiresIn:OTP_TTL},200,headers);
  }
  if(action==="verify"){
   const code=String(body.code||"");if(!/^\d{8}$/.test(code))return reply({error:"Enter the 8-digit code"},400,headers);
   const key="otp:"+purpose+":"+email,raw=await env.OTP_KV.get(key);if(!raw)return reply({error:"OTP expired or not requested"},410,headers);
   const record=JSON.parse(raw);if(record.attempts>=MAX_ATTEMPTS){await env.OTP_KV.delete(key);return reply({error:"Too many attempts. Request a new code."},429,headers)}
   if(await digest(code+env.OTP_PEPPER)!==record.hash){record.attempts++;await env.OTP_KV.put(key,JSON.stringify(record),{expirationTtl:Math.max(1,OTP_TTL-Math.floor((Date.now()-record.createdAt)/1000))});return reply({error:"Incorrect OTP"},400,headers)}
   await env.OTP_KV.delete(key);return reply({ok:true,verified:true,purpose},200,headers);
  }
  return reply({error:"Unknown action"},400,headers);
 }catch(_){return reply({error:"Internal server error"},500,headers)}
}};
