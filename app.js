const STORAGE_KEY = "taxi_income_trips_v2";
const $ = id => document.getElementById(id);
const money = n => `€${Number(n || 0).toFixed(2)}`;
let trips = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

function todayISO(){ return new Date().toISOString().slice(0,10); }
function saveTrips(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(trips)); }
function numberFromInput(id){ return parseFloat($(id).value.replace(",", ".")) || 0; }
function parseDateLocal(s){ const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); }
function isoDateLocal(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function formatShortDate(s){ return parseDateLocal(s).toLocaleDateString(undefined,{day:"2-digit",month:"short"}); }
function formatFullDate(s){ return parseDateLocal(s).toLocaleDateString(undefined,{weekday:"short",day:"2-digit",month:"short"}); }

function getWeekRange(dateStr){
  const d=parseDateLocal(dateStr), day=d.getDay() || 7;
  const monday=new Date(d); monday.setDate(d.getDate()-day+1);
  const sunday=new Date(monday); sunday.setDate(monday.getDate()+6);
  const start=isoDateLocal(monday), end=isoDateLocal(sunday);
  return {key:start,start,end,label:`${formatShortDate(start)} - ${formatShortDate(end)}`};
}
function getTripNet(t){ return t.fare + t.tip - t.expense; }
function summarize(list){
  const byPlatform={}; let fare=0,tips=0,expenses=0,cash=0;
  list.forEach(t=>{ fare+=t.fare; tips+=t.tip; expenses+=t.expense; if(t.payment==="Cash"||t.payment==="Mixed") cash+=t.fare+t.tip; byPlatform[t.platform]=(byPlatform[t.platform]||0)+getTripNet(t); });
  const net=fare+tips-expenses;
  const bestPlatform=Object.entries(byPlatform).sort((a,b)=>b[1]-a[1])[0]?.[0] || "-";
  return {fare,tips,expenses,cash,net,count:list.length,average:list.length?net/list.length:0,bestPlatform};
}
function getWeeklyGroups(){
  const groups={};
  trips.forEach(trip=>{ const r=getWeekRange(trip.date); if(!groups[r.key]) groups[r.key]={...r,trips:[]}; groups[r.key].trips.push(trip); });
  return Object.values(groups).sort((a,b)=>b.key.localeCompare(a.key)).map(g=>({...g,summary:summarize(g.trips)}));
}
function renderOverall(){
  const s=summarize(trips);
  $("totalFare").textContent=money(s.fare); $("totalTips").textContent=money(s.tips); $("totalExpenses").textContent=money(s.expenses);
  $("netProfit").textContent=money(s.net); $("tripCount").textContent=s.count; $("cashTotal").textContent=money(s.cash);
}
function renderWeekSelect(groups){
  const select=$("weekSelect"), current=select.value; select.innerHTML="";
  if(!groups.length){ select.innerHTML="<option>No weeks yet</option>"; return; }
  groups.forEach(g=>{ const o=document.createElement("option"); o.value=g.key; o.textContent=`Week: ${g.label}`; select.appendChild(o); });
  if(current && groups.some(g=>g.key===current)) select.value=current;
}
function renderSelectedWeek(groups){
  const selected=groups.find(g=>g.key===$("weekSelect").value)||groups[0];
  const s=selected?selected.summary:{fare:0,tips:0,expenses:0,net:0,count:0,average:0,cash:0,bestPlatform:"-"};
  $("weekFare").textContent=money(s.fare); $("weekTips").textContent=money(s.tips); $("weekExpenses").textContent=money(s.expenses); $("weekNet").textContent=money(s.net);
  $("weekTrips").textContent=s.count; $("weekAverage").textContent=money(s.average); $("weekCash").textContent=money(s.cash); $("weekBestPlatform").textContent=s.bestPlatform;
}
function renderWeeklyList(groups){
  const list=$("weeklyList"); list.innerHTML="";
  if(!groups.length){ list.innerHTML='<div class="empty">No weekly reports yet. Add trips first.</div>'; return; }
  groups.forEach(g=>{ const s=g.summary; const div=document.createElement("div"); div.className="week-card"; div.innerHTML=`
    <div class="week-top"><div><strong>${g.label}</strong><br><small>${s.count} trips · Best: ${s.bestPlatform}</small></div><div class="money">${money(s.net)}</div></div>
    <div class="week-grid"><div class="week-mini"><span>Fare</span><strong>${money(s.fare)}</strong></div><div class="week-mini"><span>Tips</span><strong>${money(s.tips)}</strong></div><div class="week-mini"><span>Expenses</span><strong>${money(s.expenses)}</strong></div><div class="week-mini"><span>Avg / Trip</span><strong>${money(s.average)}</strong></div></div>`;
    list.appendChild(div);
  });
}
function escapeHtml(text){ return String(text).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m])); }
function renderTrips(){
  const list=$("tripList"); list.innerHTML="";
  if(!trips.length){ list.innerHTML='<div class="empty">No trips yet. Add your first ride.</div>'; return; }
  trips.slice().reverse().forEach((trip,ri)=>{ const index=trips.length-1-ri; const div=document.createElement("div"); div.className="trip"; div.innerHTML=`
    <div class="trip-top"><div><strong>${trip.platform} • ${trip.payment}</strong><br><small>${formatFullDate(trip.date)}${trip.note ? " • " + escapeHtml(trip.note) : ""}</small></div><button onclick="deleteTrip(${index})">Delete</button></div>
    <small>Fare ${money(trip.fare)} · Tip ${money(trip.tip)} · Expense ${money(trip.expense)}</small><br><span class="money">Net ${money(getTripNet(trip))}</span>`;
    list.appendChild(div);
  });
}
function render(){ renderOverall(); const groups=getWeeklyGroups(); renderWeekSelect(groups); renderSelectedWeek(groups); renderWeeklyList(groups); renderTrips(); }
function clearInputs(){ $("fare").value=""; $("tip").value=""; $("expense").value=""; $("note").value=""; $("date").value=todayISO(); $("platform").value="Uber"; $("payment").value="App/Card"; $("fare").focus(); }
function addTrip(){
  const fare=numberFromInput("fare"), tip=numberFromInput("tip"), expense=numberFromInput("expense");
  if(!fare && !tip && !expense){ alert("Enter at least Fare, Tip, or Expense."); return; }
  trips.push({date:$("date").value||todayISO(),platform:$("platform").value,payment:$("payment").value,fare,tip,expense,note:$("note").value.trim()});
  saveTrips(); render(); clearInputs();
}
function deleteTrip(index){ if(!confirm("Delete this trip?")) return; trips.splice(index,1); saveTrips(); render(); }
function resetAll(){ if(!confirm("Delete ALL trips?")) return; trips=[]; saveTrips(); render(); }
function downloadCSV(rows, filename){
  const csv=rows.map(row=>row.map(cell=>`"${String(cell).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}), url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
function exportCSV(){
  const rows=[["Date","Week Start","Week End","Platform","Payment","Fare","Tip","Expense","Net","Note"],...trips.map(t=>{const w=getWeekRange(t.date); return [t.date,w.start,w.end,t.platform,t.payment,t.fare.toFixed(2),t.tip.toFixed(2),t.expense.toFixed(2),getTripNet(t).toFixed(2),t.note];})];
  downloadCSV(rows,`taxi-trips-${todayISO()}.csv`);
}
function exportWeeklyCSV(){
  const rows=[["Week Start","Week End","Trips","Total Fare","Total Tips","Total Expenses","Net Profit","Average Per Trip","Cash","Best Platform"],...getWeeklyGroups().map(g=>{const s=g.summary; return [g.start,g.end,s.count,s.fare.toFixed(2),s.tips.toFixed(2),s.expenses.toFixed(2),s.net.toFixed(2),s.average.toFixed(2),s.cash.toFixed(2),s.bestPlatform];})];
  downloadCSV(rows,`taxi-weekly-report-${todayISO()}.csv`);
}
function showView(view){
  ["add","weekly","trips"].forEach(v=>{ $(`${v}View`).classList.toggle("hidden",v!==view); $(`tab${v.charAt(0).toUpperCase()+v.slice(1)}`).classList.toggle("active",v===view); });
}
$("date").value=todayISO(); $("saveBtn").addEventListener("click",addTrip); $("resetBtn").addEventListener("click",resetAll); $("exportBtn").addEventListener("click",exportCSV); $("exportWeeklyBtn").addEventListener("click",exportWeeklyCSV); $("weekSelect").addEventListener("change",()=>renderSelectedWeek(getWeeklyGroups()));
$("tabAdd").addEventListener("click",()=>showView("add")); $("tabWeekly").addEventListener("click",()=>showView("weekly")); $("tabTrips").addEventListener("click",()=>showView("trips"));
if("serviceWorker" in navigator){ navigator.serviceWorker.register("service-worker.js").catch(()=>{}); }
render();
