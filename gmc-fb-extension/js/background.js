// Newby Buick GMC — Facebook Marketing Autopilot (Background Worker)
const DEFAULT_SETTINGS={dealershipName:"Newby Buick GMC",websiteUrl:"https://www.newbybuick.com",inventoryUrl:"https://www.newbybuick.com/searchnew.aspx",facebookPageId:"",location:"St. George, UT",phone:"435-673-1100",address:"1629 S Convention Center Drive, St. George, UT 84790",postTemplates:[
{id:"luxury_arrival",name:"✦ Luxury New Arrival",body:`Introducing the {year} {make} {model} — now available at {dealership}.\n\n{highlights}\n\nRefined design meets uncompromising capability. Experience it firsthand at our St. George showroom.\n\n{price_line}\n\n📍 {address}\n📞 {phone}\n🔗 {link}\n\n#NewbyBuickGMC #GMC #{model_tag} #StGeorgeUT #LuxuryDriving`},
{id:"professional_feature",name:"◆ Professional Feature",body:`{year} {make} {model} — Engineered for Excellence\n\n{specs_line}\n\n{highlights}\n\nAs Southern Utah's trusted {make} dealer, Newby Buick GMC is proud to present this exceptional vehicle.\n\n{price_line}\n\nSchedule your personal viewing today:\n📞 {phone}\n🔗 {link}\n\n#NewbyBuickGMC #{make} #{model_tag} #StGeorge #PremiumVehicles`},
{id:"weekend_exclusive",name:"◈ Weekend Exclusive",body:`THIS WEEKEND AT NEWBY BUICK GMC\n\n{year} {make} {model}\n{specs_line}\n\n{highlights}\n\nVisit us this weekend for an exclusive look. Premium trade-in values available.\n\n{price_line}\n\n📍 {dealership} — {address}\n📞 {phone}\n🔗 {link}\n\n#WeekendExclusive #NewbyBuickGMC #{model_tag} #StGeorgeUT`},
{id:"truck_power",name:"◆ Truck Showcase",body:`BUILT TO WORK. DESIGNED TO IMPRESS.\n\n{year} {make} {model}\n{specs_line}\n\n{highlights}\n\nWhether you're conquering trails near Zion or hauling through red rocks, this {model} delivers the capability and refinement you expect from {make}.\n\n{price_line}\n\nExplore it at {dealership}:\n📍 {address}\n📞 {phone}\n🔗 {link}\n\n#NewbyBuickGMC #{make} #{model_tag} #TruckLife #SouthernUtah`},
{id:"suv_family",name:"◈ SUV & Family",body:`Space. Comfort. Confidence.\n\nThe {year} {make} {model} delivers an elevated driving experience for you and your family.\n\n{highlights}\n\n{specs_line}\n\nDiscover why Southern Utah families trust {dealership}.\n\n{price_line}\n\n📍 {address}\n📞 {phone}\n🔗 {link}\n\n#NewbyBuickGMC #{make} #{model_tag} #FamilySUV #StGeorgeUT`}
],scheduleSlots:[
{day:"Monday",time:"10:00",enabled:true},{day:"Tuesday",time:"12:00",enabled:false},
{day:"Wednesday",time:"11:00",enabled:true},{day:"Thursday",time:"14:00",enabled:false},
{day:"Friday",time:"15:00",enabled:true},{day:"Saturday",time:"09:00",enabled:true},{day:"Sunday",time:"10:00",enabled:false}
],autoHashtags:true,includePhotos:true,includeLink:true};

chrome.runtime.onInstalled.addListener(async()=>{
const e=await chrome.storage.local.get("settings");if(!e.settings)await chrome.storage.local.set({settings:DEFAULT_SETTINGS});
const s=await chrome.storage.local.get(["inventory","scheduledPosts","postedHistory","analytics","scrapedVehicles"]);
if(!s.inventory)await chrome.storage.local.set({inventory:[]});
if(!s.scheduledPosts)await chrome.storage.local.set({scheduledPosts:[]});
if(!s.postedHistory)await chrome.storage.local.set({postedHistory:[]});
if(!s.scrapedVehicles)await chrome.storage.local.set({scrapedVehicles:[]});
if(!s.analytics)await chrome.storage.local.set({analytics:{totalPosts:0,totalEngagement:0,weeklyPosts:[],topPosts:[]}});
chrome.alarms.create("check-scheduled-posts",{periodInMinutes:15});
chrome.alarms.create("refresh-analytics",{periodInMinutes:60});
});

chrome.alarms.onAlarm.addListener(async a=>{
if(a.name==="check-scheduled-posts")await processScheduledPosts();
if(a.name==="refresh-analytics")await refreshAnalytics();
});

async function processScheduledPosts(){
const{scheduledPosts}=await chrome.storage.local.get("scheduledPosts");const now=new Date();let changed=false;
for(const p of scheduledPosts){if(new Date(p.scheduledTime)<=now&&p.status==="scheduled"){
p.status="ready";changed=true;
chrome.notifications.create(`post-${p.id}`,{type:"basic",iconUrl:"../icons/icon128.png",title:"Newby GMC — Post Ready!",message:`Post for ${p.vehicleName} is ready to publish.`});
}}if(changed)await chrome.storage.local.set({scheduledPosts});
}

async function refreshAnalytics(){
const{postedHistory}=await chrome.storage.local.get("postedHistory");if(!postedHistory?.length)return;
const wa=new Date(Date.now()-7*864e5);
const wp=postedHistory.filter(p=>new Date(p.postedAt)>=wa);
const te=postedHistory.reduce((s,p)=>s+(p.likes||0)+(p.comments||0)+(p.shares||0),0);
const tp=[...postedHistory].sort((a,b)=>((b.likes||0)+(b.comments||0)+(b.shares||0))-((a.likes||0)+(a.comments||0)+(a.shares||0))).slice(0,5);
await chrome.storage.local.set({analytics:{totalPosts:postedHistory.length,totalEngagement:te,weeklyPosts:wp.length,topPosts:tp,lastRefresh:new Date().toISOString()}});
}

chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{handleMessage(msg).then(sendResponse);return true;});

async function handleMessage(msg){
switch(msg.action){
case"getSettings":return(await chrome.storage.local.get("settings")).settings;
case"saveSettings":await chrome.storage.local.set({settings:msg.data});return{success:true};
case"getInventory":return(await chrome.storage.local.get("inventory")).inventory||[];
case"addInventoryItem":{const{inventory}=await chrome.storage.local.get("inventory");const n={...msg.data,id:`inv_${Date.now()}`,addedAt:new Date().toISOString()};inventory.push(n);await chrome.storage.local.set({inventory});return{success:true,item:n};}
case"addMultipleInventory":{const inv=(await chrome.storage.local.get("inventory")).inventory||[];const items=msg.data.vehicles.map((v,i)=>({...v,id:`inv_${Date.now()}_${i}`,addedAt:new Date().toISOString()}));inv.push(...items);await chrome.storage.local.set({inventory:inv});return{success:true,added:items.length};}
case"removeInventoryItem":{const inv=(await chrome.storage.local.get("inventory")).inventory||[];await chrome.storage.local.set({inventory:inv.filter(i=>i.id!==msg.data.id)});return{success:true};}
case"clearInventory":await chrome.storage.local.set({inventory:[]});return{success:true};
case"generatePost":return generatePost(msg.data);
case"generatePostForVehicle":return generatePostForVehicle(msg.data);
case"schedulePost":{const{scheduledPosts}=await chrome.storage.local.get("scheduledPosts");const n={...msg.data,id:`post_${Date.now()}`,status:"scheduled",createdAt:new Date().toISOString()};scheduledPosts.push(n);await chrome.storage.local.set({scheduledPosts});return{success:true,post:n};}
case"getScheduledPosts":return(await chrome.storage.local.get("scheduledPosts")).scheduledPosts||[];
case"cancelPost":{const p=(await chrome.storage.local.get("scheduledPosts")).scheduledPosts||[];await chrome.storage.local.set({scheduledPosts:p.filter(x=>x.id!==msg.data.id)});return{success:true};}
case"markPosted":{const s=(await chrome.storage.local.get("scheduledPosts")).scheduledPosts||[];const h=(await chrome.storage.local.get("postedHistory")).postedHistory||[];const p=s.find(x=>x.id===msg.data.id);if(p){p.status="posted";p.postedAt=new Date().toISOString();h.push(p);await chrome.storage.local.set({scheduledPosts:s.filter(x=>x.id!==msg.data.id),postedHistory:h});}return{success:true};}
case"getAnalytics":return(await chrome.storage.local.get("analytics")).analytics||{};
case"getHistory":return(await chrome.storage.local.get("postedHistory")).postedHistory||[];
case"saveScrapedVehicles":await chrome.storage.local.set({scrapedVehicles:msg.data.vehicles});return{success:true};
case"getScrapedVehicles":return(await chrome.storage.local.get("scrapedVehicles")).scrapedVehicles||[];
default:return{error:"Unknown action"};
}}

async function generatePost(data){
const{settings}=await chrome.storage.local.get("settings");
const t=settings.postTemplates.find(x=>x.id===data.templateId)||settings.postTemplates[0];
return{body:fillTemplate(t.body,data,settings),template:t.name,vehicle:`${data.year} ${data.make} ${data.model}`};
}

async function generatePostForVehicle(data){
const{settings}=await chrome.storage.local.get("settings");
const t=data.templateId?settings.postTemplates.find(x=>x.id===data.templateId):autoSelectTemplate(data,settings);
const template=t||settings.postTemplates[0];
return{body:fillTemplate(template.body,data,settings),template:template.name,vehicle:`${data.year} ${data.make} ${data.model}`,photos:data.photos||[]};
}

function autoSelectTemplate(data,settings){
const m=(data.model||"").toLowerCase(),b=(data.bodyStyle||"").toLowerCase();
if(m.includes("sierra")||m.includes("canyon")||b.includes("truck")||b.includes("cab"))return settings.postTemplates.find(t=>t.id==="truck_power");
if(m.includes("yukon")||m.includes("acadia")||m.includes("terrain")||m.includes("enclave")||m.includes("envision")||b.includes("suv"))return settings.postTemplates.find(t=>t.id==="suv_family");
return settings.postTemplates.find(t=>t.id==="luxury_arrival");
}

function fillTemplate(body,data,settings){
const hl=(data.highlights||[]).slice(0,6);
const hlStr=hl.length>0?hl.map(h=>`✦ ${h}`).join("\n"):"";
const sp=[];if(data.engine)sp.push(data.engine);if(data.transmission)sp.push(data.transmission);if(data.mpg)sp.push(data.mpg);if(data.exteriorColor)sp.push(data.exteriorColor);
const specsLine=sp.join(" · ");
let priceLine="";
if(data.salePrice&&data.msrp&&data.salePrice!==data.msrp)priceLine=`MSRP ${data.msrp} → ${data.salePrice}`;
else if(data.price)priceLine=`Starting at ${data.price}`;
else priceLine="Contact us for exclusive pricing";
const modelTag=(data.model||"").replace(/\s+/g,"").replace(/[^a-zA-Z0-9]/g,"");
let r=body.replace(/{year}/g,data.year||"").replace(/{make}/g,data.make||"GMC").replace(/{model}/g,data.model||"").replace(/{trim}/g,data.trim||"").replace(/{model_tag}/g,modelTag).replace(/{dealership}/g,settings.dealershipName).replace(/{link}/g,data.detailUrl||data.link||settings.websiteUrl).replace(/{price}/g,data.price||"Contact for pricing").replace(/{price_line}/g,priceLine).replace(/{highlights}/g,hlStr).replace(/{specs_line}/g,specsLine).replace(/{address}/g,settings.address||"").replace(/{phone}/g,settings.phone||"").replace(/{location}/g,settings.location||"");
return r.replace(/\n{3,}/g,"\n\n").trim();
}
