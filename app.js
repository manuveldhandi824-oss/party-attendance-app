// 1) Create a Supabase project, then paste your project URL and anon key below.
const SUPABASE_URL = "https://spugcjfgyhrxkdtefjdn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ";

const configured = SUPABASE_URL.startsWith("https://") &&
                   !SUPABASE_URL.includes("YOUR_") &&
                   !SUPABASE_ANON_KEY.includes("YOUR_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const PARTY_ID = "main-party"; // One active party. Change if you want separate event records.
let currentChoice = null;
let adminUser = null;
let attendanceChannel = null;
let photoChannel = null;

const $ = id => document.getElementById(id);
const adminModal = new bootstrap.Modal($("adminModal"));
const dashboardModal = new bootstrap.Modal($("dashboardModal"));

function setMessage(id, message, isError=false) {
  const el = $(id);
  el.textContent = message;
  el.style.color = isError ? "#e49a8e" : "#b58a38";
}
function requireDb() {
  if (!db) throw new Error("Supabase is not configured. Add your project URL and anon key in app.js.");
}
function formatDate(value) {
  if (!value) return "Date & time to be announced";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString([], {dateStyle:"medium",timeStyle:"short"});
}
function safeText(value, fallback) { return value && value.trim() ? value : fallback; }

async function loadParty() {
  requireDb();
  const {data,error} = await db.from("parties").select("*").eq("id", PARTY_ID).maybeSingle();
  if (error) throw error;
  if (!data) return;
  $("bannerTitle").textContent = safeText(data.title,"GRAND PARTY NIGHT");
  $("bannerGuest").textContent = safeText(data.chief_guest,"Chief Guest Name");
  $("bannerDate").textContent = formatDate(data.event_date);
  $("bannerVenue").textContent = safeText(data.venue,"Venue location to be announced");
  $("bannerMessage").textContent = safeText(data.message,"An evening of celebration, music and memories");
  const link = $("mapLink");
  if (data.map_url) { link.href = data.map_url; link.classList.remove("d-none"); }
  else { link.classList.add("d-none"); link.removeAttribute("href"); }
  $("partyTitle").value = data.title || "";
  $("chiefGuest").value = data.chief_guest || "";
  $("partyDate").value = data.event_date ? new Date(data.event_date).toISOString().slice(0,16) : "";
  $("partyVenue").value = data.venue || "";
  $("partyMessage").value = data.message || "";
  $("partyMap").value = data.map_url || "";
}

async function loadCounts() {
  requireDb();
  const {data,error} = await db.from("party_counts").select("yes_count,no_count").eq("party_id",PARTY_ID).maybeSingle();
  if (error) throw error;
  $("yesCount").textContent = data?.yes_count ?? 0;
  $("noCount").textContent = data?.no_count ?? 0;
}

async function loadGallery() {
  requireDb();
  const {data,error} = await db.storage.from("party-photos").list(PARTY_ID,{limit:100,sortBy:{column:"created_at",order:"desc"}});
  if (error) throw error;
  const gallery = $("gallery");
  gallery.replaceChildren();
  (data || []).filter(f => f.name && !f.name.endsWith("/")).forEach(file => {
    const path = `${PARTY_ID}/${file.name}`;
    const {data:urlData} = db.storage.from("party-photos").getPublicUrl(path);
    const img = document.createElement("img");
    img.className = "gallery-item";
    img.loading = "lazy";
    img.alt = "Party photo";
    img.src = urlData.publicUrl;
    gallery.appendChild(img);
  });
}

async function refreshPublicPage() {
  try { await Promise.all([loadParty(),loadCounts(),loadGallery()]); }
  catch (e) { console.error(e); if (!configured) setMessage("rsvpMessage","Admin must configure Supabase before the page can be used.",true); }
}

$("rsvpForm").addEventListener("submit", async e => {
  e.preventDefault();
  const submitter = e.submitter;
  currentChoice = submitter?.dataset.choice;
  if (!currentChoice) return;
  const name = $("employeeName").value.trim();
  const employeeId = $("employeeId").value.trim();
  if (!name || !employeeId) return setMessage("rsvpMessage","Please enter your name and employee ID.",true);
  try {
    requireDb();
    $("rsvpForm").querySelectorAll("button").forEach(b=>b.disabled=true);
    const {error} = await db.from("attendance").insert({
      party_id: PARTY_ID, employee_name:name, employee_id:employeeId, response:currentChoice
    });
    if (error) {
      if (error.code === "23505") throw new Error("This Employee ID has already submitted a response. Responses cannot be changed.");
      throw error;
    }
    setMessage("rsvpMessage",`Thank you, ${name}. Your ${currentChoice} response has been recorded.`);
    $("rsvpForm").reset();
    await loadCounts();
  } catch(err) { setMessage("rsvpMessage",err.message || "Unable to submit response.",true); }
  finally { $("rsvpForm").querySelectorAll("button").forEach(b=>b.disabled=false); }
});

$("uploadPhotosBtn").addEventListener("click", async () => {
  const files = [...$("photoInput").files];
  if (!files.length) return setMessage("photoMessage","Choose at least one photo.",true);
  try {
    requireDb();
    $("uploadPhotosBtn").disabled = true;
    for (const file of files) {
      if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
      if (file.size > 5*1024*1024) throw new Error(`${file.name} exceeds 5 MB.`);
      const cleanName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g,"-");
      const path = `${PARTY_ID}/${Date.now()}-${crypto.randomUUID()}-${cleanName}`;
      const {error} = await db.storage.from("party-photos").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
      if (error) throw error;
    }
    $("photoInput").value = "";
    setMessage("photoMessage","Photo upload complete.");
    await loadGallery();
  } catch(err) { setMessage("photoMessage",err.message || "Photo upload failed.",true); }
  finally { $("uploadPhotosBtn").disabled = false; }
});

$("adminOpenBtn").addEventListener("click",()=>adminModal.show());

$("adminLoginForm").addEventListener("submit",async e=>{
  e.preventDefault();
  try {
    requireDb();
    const {data,error} = await db.auth.signInWithPassword({email:$("adminEmail").value,password:$("adminPassword").value});
    if (error) throw error;
    adminUser = data.user;
    const {data:profile,error:profileError} = await db.from("profiles").select("role").eq("id",adminUser.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "admin") {
      await db.auth.signOut(); adminUser=null;
      throw new Error("This account is not assigned the admin role. Ask the project owner to grant admin access.");
    }
    adminModal.hide();
    dashboardModal.show();
    await Promise.all([loadParty(),loadAdminAttendance()]);
  } catch(err) { setMessage("adminLoginMessage",err.message || "Sign-in failed.",true); }
});

$("partyForm").addEventListener("submit",async e=>{
  e.preventDefault();
  try {
    requireDb();
    const payload = {
      id:PARTY_ID,title:$("partyTitle").value.trim(),chief_guest:$("chiefGuest").value.trim(),
      event_date:$("partyDate").value ? new Date($("partyDate").value).toISOString() : null,
      venue:$("partyVenue").value.trim(),message:$("partyMessage").value.trim(),
      map_url:$("partyMap").value.trim() || null,updated_at:new Date().toISOString()
    };
    const {error} = await db.from("parties").upsert(payload,{onConflict:"id"});
    if (error) throw error;
    setMessage("partySaveMessage","Banner details saved.");
    await loadParty();
  } catch(err) { setMessage("partySaveMessage",err.message || "Could not save.",true); }
});







$("deleteAllPartyDataBtn").addEventListener("click", async () => {

    if (!adminUser) {
        return setMessage("deleteDataMessage",
            "Admin login required.", true);
    }

    const confirmation = prompt(
        'Type DELETE to permanently delete all party data.'
    );

    if (confirmation !== "DELETE") {
        return setMessage("deleteDataMessage",
            "Deletion cancelled.", true);
    }

    try {
        requireDb();

        $("deleteAllPartyDataBtn").disabled = true;

        // Delete attendance records
        const { error: attendanceError } = await db
            .from("attendance")
            .delete()
            .eq("party_id", PARTY_ID);

        if (attendanceError) throw attendanceError;

        // List and delete uploaded photos
        const { data: photos, error: listError } =
            await db.storage
                .from("party-photos")
                .list(PARTY_ID);

        if (listError) throw listError;

        if (photos && photos.length > 0) {
            const paths = photos
                .filter(photo => photo.name)
                .map(photo => `${PARTY_ID}/${photo.name}`);

            const { error: photoError } =
                await db.storage
                    .from("party-photos")
                    .remove(paths);

            if (photoError) throw photoError;
        }

        // Reset attendance counts
        const { error: countError } = await db
            .from("party_counts")
            .upsert({
                party_id: PARTY_ID,
                yes_count: 0,
                no_count: 0
            });

        if (countError) throw countError;

        setMessage("deleteDataMessage",
            "Party attendance and photos deleted successfully.");

        await Promise.all([
            loadParty(),
            loadAdminAttendance()
        ]);

    } catch (err) {
        setMessage("deleteDataMessage",
            err.message || "Unable to delete party data.", true);
    } finally {
        $("deleteAllPartyDataBtn").disabled = false;
    }
});








let selectedPhotoIds = new Set();

async function loadGallery() {
    requireDb();

    const gallery = $("gallery");

    const { data: files, error } = await db.storage
        .from("party-photos")
        .list(PARTY_ID, {
            limit: 100,
            sortBy: { column: "created_at", order: "desc" }
        });

    if (error) throw error;

    gallery.replaceChildren();

    selectedPhotoIds.clear();

    (files || [])
        .filter(file => file.name && !file.name.endsWith("/"))
        .forEach(file => {

            const path = `${PARTY_ID}/${file.name}`;

            const { data: urlData } = db.storage
                .from("party-photos")
                .getPublicUrl(path);

            const card = document.createElement("div");
            card.className = "photo-card";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "photo-select";
            checkbox.value = path;

            const img = document.createElement("img");
            img.className = "gallery-item";
            img.src = urlData.publicUrl;
            img.alt = "Party photo";
            img.loading = "lazy";

            card.appendChild(checkbox);
            card.appendChild(img);

            gallery.appendChild(card);
        });

    updatePhotoSelection();
}


// Select All
document.getElementById("selectAllPhotosBtn")
.addEventListener("click", () => {
  document.querySelectorAll(".photo-select").forEach(cb => {
    cb.checked = true;
    selectedPhotoIds.add(cb.value);
  });

  updatePhotoSelection();
});

// Deselect All
document.getElementById("deselectPhotosBtn")
.addEventListener("click", () => {
  selectedPhotoIds.clear();

  document.querySelectorAll(".photo-select").forEach(cb => {
    cb.checked = false;
  });

  updatePhotoSelection();
});

// Update selection count
function updatePhotoSelection() {
  document.getElementById("selectedPhotoCount").textContent =
    `(${selectedPhotoIds.size} selected)`;

  document.getElementById("deleteSelectedPhotosBtn").disabled =
    selectedPhotoIds.size === 0;

  document.querySelectorAll(".photo-card").forEach(card => {
    const checkbox = card.querySelector(".photo-select");
    card.classList.toggle("selected", checkbox.checked);
  });
}

// Delete Selected Photos
document.getElementById("deleteSelectedPhotosBtn")
.addEventListener("click", async () => {

  if (selectedPhotoIds.size === 0) return;

  const confirmed = confirm(
    `Are you sure you want to delete ${selectedPhotoIds.size} selected photos?`
  );

  if (!confirmed) return;

  const button = document.getElementById("deleteSelectedPhotosBtn");
  button.disabled = true;

  try {
    const ids = [...selectedPhotoIds];

    // Get selected photo paths
    const { data: photos, error: fetchError } = await supabase
      .from("party_photos")
      .select("id, file_path")
      .in("id", ids);

    if (fetchError) throw fetchError;

    if (!photos || photos.length !== ids.length) {
      throw new Error("Some selected photos were not found.");
    }

    // Delete images from Supabase Storage
    const paths = photos.map(photo => photo.file_path);

    const { error: storageError } = await supabase
      .storage
      .from("party-photos")
      .remove(paths);

    if (storageError) throw storageError;

    // Delete photo records from database
    const { error: dbError } = await supabase
      .from("party_photos")
      .delete()
      .in("id", ids);

    if (dbError) {
      throw dbError;
    }

    selectedPhotoIds.clear();

    alert("Selected photos deleted successfully!");

    // Reload your existing gallery
   

async function loadGallery() {

    const gallery = document.getElementById("gallery");

    // Fetch photos from Supabase
    const { data: photos, error } = await supabase
        .from("party_photos")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Gallery error:", error);
        return;
    }

    // Display photos with selection checkbox
    gallery.innerHTML = photos.map(photo => `
        <div class="photo-card">

            <input
                type="checkbox"
                class="photo-select"
                value="${photo.id}"
            >

            <img
                src="${photo.photo_url}"
                alt="Party photo"
            >

        </div>
    `).join("");

    // Update selection count
    updatePhotoSelection();
}

// Load gallery when page opens
loadGallery();


    


  } catch (error) {
    console.error(error);
    alert("Unable to delete photos: " + error.message);
  } finally {
    button.disabled = selectedPhotoIds.size === 0;
  }
});











async function loadAdminAttendance() {
  requireDb();
  const {data,error} = await db.from("attendance").select("employee_name,employee_id,response,created_at").eq("party_id",PARTY_ID).order("created_at",{ascending:false});
  if (error) throw error;
  const tbody = $("attendanceRows");
  tbody.replaceChildren();
  if (!data?.length) { tbody.innerHTML='<tr><td colspan="4">No responses yet.</td></tr>'; return; }
  data.forEach(row=>{
    const tr=document.createElement("tr");
    [row.employee_name,row.employee_id].forEach(value=>{const td=document.createElement("td");td.textContent=value;tr.appendChild(td);});
    const response=document.createElement("td"); const badge=document.createElement("span");
    badge.className=`badge ${row.response==="YES"?"badge-yes":"badge-no"}`;badge.textContent=row.response;response.appendChild(badge);tr.appendChild(response);
    const date=document.createElement("td");date.textContent=new Date(row.created_at).toLocaleString();tr.appendChild(date);
    tbody.appendChild(tr);
  });
}
$("refreshAttendanceBtn").addEventListener("click",async()=>{try{await Promise.all([loadAdminAttendance(),loadCounts()]);}catch(e){setMessage("partySaveMessage",e.message,true);}});
$("adminLogoutBtn").addEventListener("click",async()=>{await db.auth.signOut();adminUser=null;dashboardModal.hide();});

function subscribeLive() {
  if (!db) return;
  attendanceChannel = db.channel("party-count-live")
    .on("postgres_changes",{event:"*",schema:"public",table:"party_counts",filter:`party_id=eq.${PARTY_ID}`},()=>loadCounts())
    .subscribe();
  photoChannel = db.channel("party-photo-live")
    .on("postgres_changes",{event:"*",schema:"storage",table:"objects"},()=>loadGallery())
    .subscribe();
  db.channel("party-attendance-admin-live")
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"attendance",filter:`party_id=eq.${PARTY_ID}`},()=>{if(adminUser)loadAdminAttendance();})
    .subscribe();
}


refreshPublicPage().then(subscribeLive);
