// ============================================================
// Newby Buick GMC — Dashboard Controller
// ============================================================

const send = (msg) => new Promise((r) => chrome.runtime.sendMessage(msg, r));

function toast(text, type = "ok") {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.className = `toast toast--${type}`;
  requestAnimationFrame(() => el.classList.add("toast--vis"));
  setTimeout(() => el.classList.remove("toast--vis"), 3200);
}

const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
const fmtDT = (iso) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

// ── Tab Nav ──
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".nav").forEach((n) => n.classList.remove("active"));
  const tab = document.getElementById(`tab-${name}`);
  const nav = document.querySelector(`.nav[data-tab="${name}"]`);
  if (tab) tab.classList.add("active");
  if (nav) nav.classList.add("active");
  location.hash = name;
  loaders[name]?.();
}
window.switchTab = switchTab;

const loaders = { dashboard: loadDash, inventory: loadInv, create: loadCreate, schedule: loadSched, analytics: loadAnalytics, settings: loadSettings };

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".nav").forEach((n) => n.addEventListener("click", (e) => { e.preventDefault(); switchTab(n.dataset.tab); }));
  switchTab(location.hash.replace("#", "") || "dashboard");

  document.getElementById("btn-open-new").onclick = () => chrome.tabs.create({ url: "https://www.newbybuick.com/searchnew.aspx" });
  document.getElementById("btn-open-used").onclick = () => chrome.tabs.create({ url: "https://www.newbybuick.com/searchused.aspx" });
  document.getElementById("btn-add-manual").onclick = addManual;
  document.getElementById("btn-generate").onclick = generatePost;
  document.getElementById("btn-regenerate").onclick = generatePost;
  document.getElementById("btn-copy").onclick = copyPost;
  document.getElementById("btn-paste-fb").onclick = pasteFB;
  document.getElementById("btn-schedule").onclick = schedulePost;
  document.getElementById("btn-post-now").onclick = () => chrome.tabs.create({ url: "https://www.facebook.com/" });
  document.getElementById("btn-save").onclick = saveSettings;
});

// ═══════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════
async function loadDash() {
  const [inv, sched, hist, analytics] = await Promise.all([
    send({ action: "getInventory" }),
    send({ action: "getScheduledPosts" }),
    send({ action: "getHistory" }),
    send({ action: "getAnalytics" }),
  ]);

  document.getElementById("kpi-dash").innerHTML = [
    kpi("📋", "r", (inv||[]).length, "Inventory"),
    kpi("📅", "g", (sched||[]).length, "Scheduled"),
    kpi("📝", "b", (hist||[]).length, "Posted"),
    kpi("❤️", "gr", analytics?.totalEngagement || 0, "Engagement"),
  ].join("");

  const activity = [
    ...(hist||[]).map((h) => ({ icon: "📝", text: `Posted: ${h.vehicleName}`, date: h.postedAt })),
    ...(inv||[]).map((i) => ({ icon: "🚗", text: `${i.year} ${i.make} ${i.model}`, date: i.addedAt })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

  document.getElementById("dash-activity").innerHTML = activity.length === 0
    ? '<div class="empty">🚀<br>Get started by scraping inventory from newbybuick.com!</div>'
    : activity.map((a) => row(a.icon, a.text, fmtDate(a.date))).join("");

  const upcoming = (sched||[]).sort((a,b) => new Date(a.scheduledTime) - new Date(b.scheduledTime)).slice(0, 4);
  document.getElementById("dash-upcoming").innerHTML = upcoming.length === 0
    ? '<div class="empty">📅<br>No posts scheduled</div>'
    : upcoming.map((p) => row(p.status === "ready" ? "✅" : "⏰", p.vehicleName || "Post", `${fmtDT(p.scheduledTime)} · <span class="badge badge--${p.status === "ready" ? "green" : "gold"}">${p.status}</span>`)).join("");
}

// ═══════════════════════════════════════
// INVENTORY
// ═══════════════════════════════════════
async function loadInv() {
  const inv = (await send({ action: "getInventory" })) || [];
  document.getElementById("inv-count").textContent = inv.length;
  const el = document.getElementById("inv-list");

  if (inv.length === 0) { el.innerHTML = '<div class="empty">🚗<br>No vehicles yet — scrape from the website or add manually</div>'; return; }

  el.innerHTML = inv.map((v) => `
    <div class="row">
      <div class="row__thumb">${v.photoUrl ? `<img src="${v.photoUrl}" alt="">` : "🚗"}</div>
      <div class="row__info">
        <div class="row__title">${v.year} ${v.make} ${v.model} ${v.trim ? "— " + v.trim : ""}</div>
        <div class="row__meta">${v.price || ""} ${v.vin ? "· VIN: ..." + v.vin.slice(-6) : ""} · ${fmtDate(v.addedAt)} ${v.photos && v.photos.length > 0 ? "· " + v.photos.length + " photos" : ""}</div>
      </div>
      <div class="row__acts">
        <button class="btn btn--sm" onclick="quickPost('${v.id}')">Create Post</button>
        <button class="btn btn--sm btn--danger" onclick="removeVehicle('${v.id}')">✕</button>
      </div>
    </div>
  `).join("");
}

async function addManual() {
  const year = document.getElementById("m-year").value;
  const make = document.getElementById("m-make").value;
  const model = document.getElementById("m-model").value;
  if (!year || !model) return toast("Enter at least year and model", "err");

  await send({ action: "addManualVehicle", data: {
    year, make, model,
    trim: document.getElementById("m-trim").value,
    listingUrl: document.getElementById("m-url").value,
    photoUrl: document.getElementById("m-photo").value,
  }});
  document.getElementById("m-year").value = "";
  document.getElementById("m-model").value = "";
  document.getElementById("m-trim").value = "";
  document.getElementById("m-url").value = "";
  document.getElementById("m-photo").value = "";
  toast("Vehicle added!");
  loadInv();
}

window.removeVehicle = async (id) => {
  if (!confirm("Remove this vehicle?")) return;
  await send({ action: "removeVehicle", data: { id } });
  toast("Removed"); loadInv();
};

window.quickPost = (id) => {
  switchTab("create");
  setTimeout(() => { document.getElementById("c-vehicle").value = id; }, 150);
};

// ═══════════════════════════════════════
// CREATE POST
// ═══════════════════════════════════════
let currentPost = null;

async function loadCreate() {
  const [inv, templates] = await Promise.all([
    send({ action: "getInventory" }),
    send({ action: "getTemplates" }),
  ]);

  const vSel = document.getElementById("c-vehicle");
  const val = vSel.value;
  vSel.innerHTML = '<option value="">— Select from inventory —</option>';
  (inv || []).forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.id;
    opt.textContent = `${v.year} ${v.make} ${v.model} ${v.trim || ""}`.trim();
    vSel.appendChild(opt);
  });
  if (val) vSel.value = val;

  const tSel = document.getElementById("c-template");
  tSel.innerHTML = "";
  Object.values(templates || {}).forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t.id;
    opt.textContent = `${t.emoji} ${t.name}`;
    tSel.appendChild(opt);
  });

  // Default schedule time: next hour
  const now = new Date();
  now.setHours(now.getHours() + 1, 0, 0, 0);
  document.getElementById("c-time").value = now.toISOString().slice(0, 16);
}

async function generatePost() {
  const vehicleId = document.getElementById("c-vehicle").value;
  const templateId = document.getElementById("c-template").value;
  if (!vehicleId) return toast("Select a vehicle first", "err");

  const inventory = await send({ action: "getInventory" });
  const result = await send({ action: "generatePost", data: { vehicleId, templateId, inventory } });

  if (result.error) return toast(result.error, "err");

  currentPost = result;
  document.getElementById("preview").textContent = result.body;
  document.getElementById("btn-copy").disabled = false;
  document.getElementById("btn-paste-fb").disabled = false;
  document.getElementById("post-actions").style.display = "flex";
  document.getElementById("btn-regenerate").style.display = "block";

  // Photo strip
  const strip = document.getElementById("photo-strip");
  if (result.photos && result.photos.length > 0) {
    strip.style.display = "flex";
    strip.innerHTML = result.photos.slice(0, 8).map((p) => `<img src="${p}" alt="Vehicle photo">`).join("");
  } else {
    strip.style.display = "none";
  }

  toast(`Generated ${result.templateName} post for ${result.vehicleName}`);
}

function copyPost() {
  if (!currentPost) return;
  navigator.clipboard.writeText(currentPost.body).then(() => toast("Copied to clipboard!"));
}

function pasteFB() {
  if (!currentPost) return;
  chrome.tabs.query({ url: "*://*.facebook.com/*" }, (tabs) => {
    if (tabs.length > 0) {
      chrome.tabs.sendMessage(tabs[0].id, { action: "pastePost", data: { body: currentPost.body } });
      toast("Pasted to Facebook tab!", "info");
    } else {
      toast("No Facebook tab open — click 'Open Facebook' first", "err");
    }
  });
}

async function schedulePost() {
  if (!currentPost) return;
  const time = document.getElementById("c-time").value;
  if (!time) return toast("Pick a date and time", "err");

  await send({ action: "schedulePost", data: {
    body: currentPost.body,
    vehicleName: currentPost.vehicleName,
    photos: currentPost.photos,
    scheduledTime: new Date(time).toISOString(),
  }});

  toast(`Scheduled for ${fmtDT(new Date(time).toISOString())}!`);
  currentPost = null;
  document.getElementById("preview").innerHTML = '<div class="empty">✅<br>Scheduled! Generate another post or check the Schedule tab.</div>';
  document.getElementById("post-actions").style.display = "none";
  document.getElementById("photo-strip").style.display = "none";
}

// ═══════════════════════════════════════
// SCHEDULE
// ═══════════════════════════════════════
async function loadSched() {
  const [settings, sched] = await Promise.all([
    send({ action: "getSettings" }),
    send({ action: "getScheduledPosts" }),
  ]);

  const slots = settings?.scheduleSlots || [];
  document.getElementById("slots").innerHTML = `<div class="slot-grid">${slots.map((s) =>
    `<div class="slot ${s.enabled ? "slot--on" : ""}"><div><div class="slot__day">${s.day}</div><div class="slot__time">${s.time}</div></div><span class="badge ${s.enabled ? "badge--green" : ""}"">${s.enabled ? "Active" : "Off"}</span></div>`
  ).join("")}</div>`;

  const el = document.getElementById("sched-list");
  if (!sched || sched.length === 0) { el.innerHTML = '<div class="empty">📅<br>Nothing scheduled</div>'; return; }

  el.innerHTML = sched.sort((a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime)).map((p) => `
    <div class="row">
      <div class="row__thumb">${p.status === "ready" ? "✅" : "⏰"}</div>
      <div class="row__info">
        <div class="row__title">${p.vehicleName || "Post"}</div>
        <div class="row__meta">${fmtDT(p.scheduledTime)} · <span class="badge badge--${p.status === "ready" ? "green" : "gold"}">${p.status}</span></div>
      </div>
      <div class="row__acts">
        ${p.status === "ready" ? `<button class="btn btn--sm btn--primary" onclick="markPosted('${p.id}')">Mark Posted</button>` : ""}
        <button class="btn btn--sm btn--danger" onclick="cancelPost('${p.id}')">Cancel</button>
      </div>
    </div>
  `).join("");
}

window.cancelPost = async (id) => { if (!confirm("Cancel?")) return; await send({ action: "cancelPost", data: { id } }); toast("Cancelled"); loadSched(); };
window.markPosted = async (id) => { await send({ action: "markPosted", data: { id } }); toast("Marked as posted!"); loadSched(); };

// ═══════════════════════════════════════
// ANALYTICS
// ═══════════════════════════════════════
async function loadAnalytics() {
  const [analytics, hist] = await Promise.all([
    send({ action: "getAnalytics" }),
    send({ action: "getHistory" }),
  ]);

  document.getElementById("kpi-analytics").innerHTML = [
    kpi("📝", "b", analytics?.totalPosts || 0, "Total Posts"),
    kpi("❤️", "gr", analytics?.totalEngagement || 0, "Engagement"),
    kpi("📅", "g", analytics?.weeklyPosts || 0, "This Week"),
  ].join("");

  // Chart
  drawChart(hist || []);

  // History
  const el = document.getElementById("history-list");
  if (!hist || hist.length === 0) { el.innerHTML = '<div class="empty">📜<br>No posts yet</div>'; return; }
  el.innerHTML = hist.sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt)).map((p) =>
    row("📝", p.vehicleName || "Post", `Posted ${fmtDate(p.postedAt)}`)
  ).join("");
}

function drawChart(hist) {
  const canvas = document.getElementById("chart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.offsetWidth * dpr;
  canvas.height = 220 * dpr;
  ctx.scale(dpr, dpr);
  const w = canvas.offsetWidth, h = 220;
  const pad = { t: 16, r: 16, b: 34, l: 42 };

  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), count: hist.filter((p) => p.postedAt?.slice(0, 10) === key).length });
  }

  const max = Math.max(1, ...days.map((d) => d.count));
  const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
  const bw = cw / days.length;

  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#1c2536"; ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) { const y = pad.t + (ch / 4) * i; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); }

  days.forEach((d, i) => {
    const bh = (d.count / max) * ch;
    const x = pad.l + i * bw + bw * .2, bww = bw * .6;
    const y = pad.t + ch - bh;
    const g = ctx.createLinearGradient(x, y, x, pad.t + ch);
    g.addColorStop(0, "#c5382a"); g.addColorStop(1, "rgba(197,56,42,.12)");
    ctx.fillStyle = g;
    const r = Math.min(3, bww / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + bww - r, y);
    ctx.quadraticCurveTo(x + bww, y, x + bww, y + r); ctx.lineTo(x + bww, pad.t + ch);
    ctx.lineTo(x, pad.t + ch); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.fill();
    ctx.fillStyle = "#5c6b82"; ctx.font = "9px Outfit"; ctx.textAlign = "center";
    ctx.fillText(d.label, pad.l + i * bw + bw / 2, h - 8);
  });
  ctx.fillStyle = "#5c6b82"; ctx.font = "10px Outfit"; ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) ctx.fillText(Math.round((max / 4) * (4 - i)), pad.l - 6, pad.t + (ch / 4) * i + 4);
}

// ═══════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════
async function loadSettings() {
  const [settings, templates] = await Promise.all([
    send({ action: "getSettings" }),
    send({ action: "getTemplates" }),
  ]);
  if (settings) {
    document.getElementById("s-name").value = settings.dealershipName || "";
    document.getElementById("s-web").value = settings.websiteUrl || "";
    document.getElementById("s-phone").value = settings.phone || "";
    document.getElementById("s-addr").value = settings.address || "";
  }

  const el = document.getElementById("tmpl-list");
  el.innerHTML = Object.values(templates || {}).map((t) =>
    `<div class="tmpl"><div class="tmpl__name">${t.emoji} ${t.name}</div><div class="tmpl__body">${t.variants[0].substring(0, 200)}...</div></div>`
  ).join("");
}

async function saveSettings() {
  const current = await send({ action: "getSettings" });
  await send({ action: "saveSettings", data: {
    ...current,
    dealershipName: document.getElementById("s-name").value,
    websiteUrl: document.getElementById("s-web").value,
    phone: document.getElementById("s-phone").value,
    address: document.getElementById("s-addr").value,
  }});
  toast("Settings saved!");
}

// ═══════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════
function kpi(icon, color, value, label) {
  return `<div class="kpi"><div class="kpi__ic kpi__ic--${color}">${icon}</div><div><div class="kpi__v">${value}</div><div class="kpi__l">${label}</div></div></div>`;
}

function row(icon, title, meta) {
  return `<div class="row"><div class="row__thumb">${icon}</div><div class="row__info"><div class="row__title">${title}</div><div class="row__meta">${meta}</div></div></div>`;
}
