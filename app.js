// Add your Supabase project URL and anon key after creating the project.
// Never put a service_role key in browser code.
const SUPABASE_URL = "YOUR_SUPABASE_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_") && !SUPABASE_ANON_KEY.includes("YOUR_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

let lang = "ar", mode = "report", selected = null, marker = null;
const map = L.map("map").setView([21.505, 39.178], 15); // approximate neighborhood map center; replace with GIS boundary/extent
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
map.on("click", e => { selected = e.latlng; document.getElementById("location").value = `${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`; if(marker) map.removeLayer(marker); marker=L.marker(e.latlng).addTo(map).bindPopup("الموقع المحدد / Selected location").openPopup(); });
const $ = id => document.getElementById(id);
const labels = {sidewalk_issue:"رصيف متضرر",obstacle:"عوائق على الرصيف",missing_ramp:"منحدر غير متوفر",narrow_sidewalk:"رصيف ضيق",lighting:"ضعف الإنارة",tree:"اقتراح تشجير",rating:"تقييم رصيف"};
function setMode(m){
 mode=m; $("message").textContent="";
 const kind=$("kind");
 if(m==="tree"){kind.innerHTML='<option value="tree">اقتراح زراعة شجرة للتظليل</option><option value="green_space">إضافة مساحة خضراء</option><option value="shade">تحسين التظليل</option>';}
 else if(m==="rating"){kind.innerHTML='<option value="rating">تقييم رصيف</option>';}
 else {kind.innerHTML='<option value="sidewalk_issue">رصيف متضرر</option><option value="obstacle">عوائق على الرصيف</option><option value="missing_ramp">منحدر غير متوفر</option><option value="narrow_sidewalk">رصيف ضيق</option><option value="lighting">ضعف الإنارة</option>';}
}
document.querySelectorAll(".action").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));$("formArea").hidden=b.dataset.tab!=="form";$("feedArea").hidden=b.dataset.tab!=="feed";if(b.dataset.tab==="feed")loadFeed();}));
$("langBtn").onclick=()=>{lang=lang==="ar"?"en":"ar";document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.querySelectorAll("[data-ar][data-en]").forEach(el=>el.textContent=el.dataset[lang]);$("langBtn").textContent=lang==="ar"?"English":"العربية";};
$("contributionForm").addEventListener("submit",async e=>{
 e.preventDefault(); const msg=$("message"),btn=$("submitBtn");
 if(!selected){msg.textContent=lang==="ar"?"حدّد الموقع أولًا بالضغط على الخريطة.":"Please select a location on the map first.";return;}
 if(!db){msg.textContent=lang==="ar"?"قاعدة البيانات غير مربوطة بعد. أضف بيانات Supabase في app.js ثم أعد النشر.":"Database is not connected yet. Add Supabase credentials in app.js and redeploy.";return;}
 btn.disabled=true; msg.textContent=lang==="ar"?"جارٍ حفظ المشاركة...":"Saving...";
 const payload={category:$("kind").value,details:$("details").value.trim()||null,latitude:selected.lat,longitude:selected.lng,status:"pending"};
 const {error}=await db.from("contributions").insert(payload);
 btn.disabled=false;
 if(error){msg.textContent=(lang==="ar"?"تعذر الحفظ: ":"Could not save: ")+error.message;return;}
 msg.textContent=lang==="ar"?"وصلت مشاركتك! ستظهر بعد المراجعة.":"Contribution received! It will appear after moderation.";
 $("details").value=""; loadFeed();
});
async function loadFeed(){
 if(!db){$("feed").innerHTML='<div class="muted">اربط Supabase لعرض المشاركات الحية. / Connect Supabase to show live contributions.</div>';return;}
 const {data,error}=await db.from("contributions").select("id,category,details,created_at,status").eq("status","approved").order("created_at",{ascending:false}).limit(30);
 if(error){$("feed").textContent=error.message;return;}
 const {count:all}=await db.from("contributions").select("*",{count:"exact",head:true});
 const {count:issues}=await db.from("contributions").select("*",{count:"exact",head:true}).in("category",["sidewalk_issue","obstacle","missing_ramp","narrow_sidewalk","lighting"]);
 const {count:trees}=await db.from("contributions").select("*",{count:"exact",head:true}).in("category",["tree","green_space","shade"]);
 $("countAll").textContent=all??0;$("countIssues").textContent=issues??0;$("countTrees").textContent=trees??0;
 $("feed").innerHTML=data.length?data.map(x=>`<div class="item"><div><b>${labels[x.category]||x.category}</b><div class="muted">${(x.details||"").replace(/[<>&"]/g,"")}</div></div><span class="tag">معتمد</span></div>`).join(""):'<div class="muted">لا توجد مشاركات معتمدة بعد.</div>';
}
if(db){loadFeed();db.channel("contributions-live").on("postgres_changes",{event:"*",schema:"public",table:"contributions"},loadFeed).subscribe();}
