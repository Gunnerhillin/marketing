document.addEventListener("DOMContentLoaded",async()=>{
const send=m=>new Promise(r=>chrome.runtime.sendMessage(m,r));
const analytics=await send({action:"getAnalytics"});
const scheduled=await send({action:"getScheduledPosts"});
const history=await send({action:"getHistory"});
document.getElementById("stat-scheduled").textContent=(scheduled||[]).length;
document.getElementById("stat-posted").textContent=(history||[]).length;
document.getElementById("stat-engagement").textContent=analytics?.totalEngagement||0;
const list=document.getElementById("upcoming-list");
const upcoming=(scheduled||[]).filter(p=>p.status==="scheduled"||p.status==="ready").sort((a,b)=>new Date(a.scheduledTime)-new Date(b.scheduledTime)).slice(0,3);
if(!upcoming.length){list.innerHTML='<div class="upcoming__empty">No upcoming posts</div>';}
else{upcoming.forEach(p=>{const t=new Date(p.scheduledTime);const el=document.createElement("div");el.className="upcoming__item";
el.innerHTML=`<div class="upcoming__dot upcoming__dot--${p.status}"></div><div class="upcoming__info"><div class="upcoming__vehicle">${p.vehicleName||"Post"}</div><div class="upcoming__time">${t.toLocaleDateString()} at ${t.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</div></div>`;
list.appendChild(el);});}
["btn-new-post","btn-inventory","btn-schedule","btn-analytics"].forEach(id=>{
const tab={["btn-new-post"]:"create",["btn-inventory"]:"inventory",["btn-schedule"]:"schedule",["btn-analytics"]:"analytics"}[id]||"dashboard";
document.getElementById(id)?.addEventListener("click",e=>{e.preventDefault();chrome.tabs.create({url:chrome.runtime.getURL(`pages/dashboard.html#${tab}`)});});});
document.getElementById("btn-dashboard")?.addEventListener("click",e=>{e.preventDefault();chrome.tabs.create({url:chrome.runtime.getURL("pages/dashboard.html")});});
document.getElementById("btn-scrape")?.addEventListener("click",e=>{e.preventDefault();chrome.tabs.create({url:chrome.runtime.getURL("pages/dashboard.html#inventory")});});
});
