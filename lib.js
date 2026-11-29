/* Shared data layer: Supabase when configured, otherwise demo data in this browser. */
(function(){
const C=window.SK_CONFIG||{};
const live=!!(C.supabaseUrl&&C.supabaseAnonKey&&window.supabase);
const client=live?window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{auth:{persistSession:true,detectSessionInUrl:true}}):null;
const KEY="sk-demo-v3";
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const token=()=>{const a=new Uint8Array(18);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,"0")).join("")};
function iso(d){const x=new Date();x.setDate(x.getDate()+d);return new Date(x-x.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
function seed(){
 const S={settings:{main:{name:"Subhakaryam Events",phone:"+91 00000 00000",address:"Kavali, SPSR Nellore district, Andhra Pradesh 524201",email:""}},halls:{},vendors:{},catalogue:{},bookings:{},payments:{},vpayments:{},notes:{},holds:{}};
 S.halls={h1:{name:"Sample Kalyana Mandapam A",area:"Sample area North",capacity:800,ac:"AC",contact:"Manager",phone:"",rent:"",notes:"Sample"},h2:{name:"Sample Convention Hall B",area:"Sample area South",capacity:1200,ac:"AC",contact:"",phone:"",rent:"",notes:"Sample"},h3:{name:"Sample Function Hall C",area:"Sample area East",capacity:300,ac:"Non-AC",contact:"",phone:"",rent:"",notes:"Sample"}};
 S.vendors={v1:{name:"Decorator A (sample)",cat:"Decoration",phone:"",rate:45000,unit:"event",score:82},v2:{name:"Photographer A (sample)",cat:"Photo and video",phone:"",rate:12000,unit:"day",score:78},v3:{name:"Caterer A (sample)",cat:"Catering",phone:"",rate:200,unit:"plate",score:75},v4:{name:"Beautician A (sample)",cat:"Makeup",phone:"",rate:9000,unit:"person",score:80},v5:{name:"Beautician B (sample)",cat:"Makeup",phone:"",rate:7500,unit:"person",score:71,backup:true},v6:{name:"Tent house A (sample)",cat:"Tent, sound and lights",phone:"",rate:25000,unit:"event",score:74}};
 S.catalogue={c1:{name:"Stage and mandapam decoration",cat:"Decoration",rate:60000},c2:{name:"Theme decoration",cat:"Decoration",rate:8000},c3:{name:"Photography and video",cat:"Photo and video",rate:15000},c4:{name:"Veg meals (per plate)",cat:"Catering",rate:250},c5:{name:"Bridal makeup",cat:"Makeup",rate:12000},c6:{name:"Tent, sound and lights",cat:"Tent, sound and lights",rate:30000},c7:{name:"Anchor and games",cat:"Entertainment",rate:4000},c8:{name:"Coordination fee",cat:"Coordination",rate:10000}};
 S.settings.main.packages=[{name:"Complete wedding",items:["c1","c3","c4","c5","c6","c8"]},{name:"Birthday party",items:["c2","c3","c7"]},{name:"Housewarming",items:["c2","c3","c6"]}];
 const it=(cat,name,qty,rate,vendorId,cost,vstatus,fn)=>({cat,name,desc:"",qty,rate,vendorId,cost,vstatus,fn:fn||"Whole event"});
 S.bookings.b1={code:"SK-2611-001",status:"active",type:"Wedding",date:iso(77),guests:600,hallId:"h1",venue:"",customer:{name:"Ravi family (sample)",phone:""},functions:[{name:"Haldi",date:iso(76),time:"10:00"},{name:"Muhurtham",date:iso(77),time:"06:30"},{name:"Reception",date:iso(77),time:"19:00"}],
  items:[it("Decoration","Stage and mandapam decoration",1,60000,"v1",45000,"confirmed","Muhurtham"),it("Photo and video","Photography and video",2,15000,"v2",24000,"confirmed"),it("Catering","Veg meals",600,250,"v3",120000,"confirmed","Reception"),it("Tent, sound and lights","Tent, sound and lights",1,30000,"v6",25000,"confirmed"),it("Makeup","Bridal makeup",1,12000,"",0,"unassigned","Muhurtham")],
  discount:5000,schedule:[{label:"Advance",amount:70500,due:iso(-4)},{label:"Second instalment",amount:110000,due:iso(60)},{label:"Balance",amount:96500,due:iso(75)}],
  agreement:{sentAt:new Date(Date.now()-6*864e5).toISOString(),signedAt:iso(-4),version:1},trackToken:token(),tasks:[],runsheet:[],createdAt:new Date().toISOString()};
 S.bookings.b2={code:"SK-2611-002",status:"active",type:"Kids birthday",date:iso(21),guests:40,hallId:"",venue:"Customer's home",customer:{name:"Lakshmi garu (sample)",phone:""},functions:[],items:[it("Decoration","Theme decoration",1,8000,"",0,"unassigned"),it("Photo and video","Photography",1,6000,"",0,"unassigned")],discount:0,schedule:[{label:"Advance",amount:7000,due:iso(2)},{label:"Balance",amount:7000,due:iso(19)}],agreement:{},trackToken:"",tasks:[],runsheet:[],createdAt:new Date().toISOString()};
 S.payments.p1={bookingId:"b1",amount:70500,date:iso(-4),mode:"UPI",ref:"",receiptNo:"R-SK-2611-001-1",by:"Demo"};
 S.vpayments.vp1={bookingId:"b1",vendorId:"v1",amount:15000,date:iso(-3),mode:"UPI",ref:"",by:"Demo"};
 S.holds["h1_"+iso(77)]={hallId:"h1",date:iso(77),state:"booked",bookingId:"b1"};
 return S}
function demo(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s)return s}catch(_){}const s=seed();try{localStorage.setItem(KEY,JSON.stringify(s))}catch(_){}return s}
function demoSave(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(_){}}
let listeners=[],store={};
const SK={live,client,uid,token,
 async session(){if(!live)return{user:{email:"demo@local"}};const{data}=await client.auth.getSession();return data.session},
 async signIn(email){return client.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}})},
 async signOut(){if(live)await client.auth.signOut();location.reload()},
 async load(){
  if(!live){store=demo();return store}
  const out={};let from=0;for(;;){const{data,error}=await client.from("docs").select("col,id,data").range(from,from+999);if(error)throw error;data.forEach(r=>{(out[r.col]=out[r.col]||{})[r.id]=r.data});if(data.length<1000)break;from+=1000}
  store=out;
  client.channel("docs").on("postgres_changes",{event:"*",schema:"public",table:"docs"},p=>{const r=p.new&&p.new.col?p.new:p.old;if(!r||!r.col)return;store[r.col]=store[r.col]||{};if(p.eventType==="DELETE")delete store[r.col][r.id];else store[r.col][r.id]=p.new.data;listeners.forEach(f=>f())}).subscribe();
  return store},
 on(f){listeners.push(f)},
 async put(col,id,data){(store[col]=store[col]||{})[id]=data;if(!live){demoSave(store);listeners.forEach(f=>f());return}
  const{error}=await client.from("docs").upsert({col,id,data});if(error)throw error;listeners.forEach(f=>f())},
 async del(col,id){if(store[col])delete store[col][id];if(!live){demoSave(store);listeners.forEach(f=>f());return}
  const{error}=await client.from("docs").delete().eq("col",col).eq("id",id);if(error)throw error;listeners.forEach(f=>f())},
 async track(tok){
  if(live){const{data,error}=await client.rpc("get_tracking",{tok});if(error)throw error;return data}
  const s=demo();const e=Object.entries(s.bookings||{}).find(([,b])=>b.trackToken===tok);if(!e)return{status:"invalid"};const[id,b]=e;const biz=s.settings.main||{};
  if(b.trackClosed||["finished","cancelled"].includes(b.status))return{status:"expired",business:{name:biz.name,phone:biz.phone},customer:b.customer?.name,type:b.type};
  const h=s.halls[b.hallId];return{status:"ok",business:{name:biz.name,phone:biz.phone,address:biz.address},code:b.code,type:b.type,date:b.date,guests:b.guests,customer:b.customer?.name,venue:h?{name:h.name,area:h.area}:{name:b.venue},functions:b.functions||[],items:(b.items||[]).map(i=>({fn:i.fn,name:i.name,desc:i.desc,qty:i.qty,rate:i.rate,cat:i.cat,vendor:s.vendors[i.vendorId]?.name||null,vstatus:i.vstatus})),discount:b.discount||0,schedule:b.schedule||[],payments:Object.values(s.payments||{}).filter(p=>p.bookingId===id).map(p=>({date:p.date,amount:p.amount,mode:p.mode,receiptNo:p.receiptNo})),agreement:{sentAt:b.agreement?.sentAt,signedAt:b.agreement?.signedAt},tasks:(b.tasks||[]).filter(t=>t.customer!==false).map(t=>({title:t.title,due:t.due,done:t.done})),runsheet:(b.runsheet||[]).map(r=>({time:r.time,fn:r.fn,what:r.what})),eventDone:!!b.eventDone}},
 resetDemo(){try{localStorage.removeItem(KEY)}catch(_){}location.reload()}
};
window.SK=SK;
})();
