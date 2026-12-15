/* ---------- Data ---------- */
const DEPARTMENTS = [
  { id: "general",    name: "General Medicine", blurb: "Fever, infections, diabetes and routine health check-ups." },
  { id: "cardiology", name: "Cardiology",       blurb: "Heart care, ECG, blood pressure and cholesterol management." },
  { id: "ortho",      name: "Orthopaedics",     blurb: "Bone, joint and spine problems, fractures and sports injuries." },
  { id: "paeds",      name: "Paediatrics",      blurb: "Health care and vaccinations for infants, children and teens." },
  { id: "gynae",      name: "Gynaecology",      blurb: "Women's health, pregnancy care and family planning." },
  { id: "derma",      name: "Dermatology",      blurb: "Skin, hair and nail conditions, allergies and cosmetic care." },
  { id: "ent",        name: "ENT",              blurb: "Ear, nose and throat care including hearing tests." },
  { id: "neuro",      name: "Neurology",        blurb: "Headache, seizures, stroke follow-up and nerve disorders." }
];

// days: 0 = Sunday ... 6 = Saturday. Times are 24h, slots are 30 minutes.
const DOCTORS = [
  { id: 1,  name: "Dr. Anitha Raman",   dept: "general",    exp: 14, fee: 400,  days: [1,2,3,4,5,6], start: "09:00", end: "13:00" },
  { id: 2,  name: "Dr. Karthik Subramanian", dept: "general", exp: 8,  fee: 350,  days: [1,2,3,4,5],   start: "13:00", end: "17:00" },
  { id: 3,  name: "Dr. Meera Nair",     dept: "cardiology", exp: 18, fee: 800,  days: [1,3,5],       start: "09:00", end: "14:00" },
  { id: 4,  name: "Dr. Rajesh Kumar",   dept: "ortho",      exp: 12, fee: 700,  days: [2,4,6],       start: "10:00", end: "16:00" },
  { id: 5,  name: "Dr. Priya Venkatesh", dept: "paeds",     exp: 10, fee: 500,  days: [1,2,3,4,5,6], start: "09:00", end: "13:00" },
  { id: 6,  name: "Dr. Lakshmi Iyer",   dept: "gynae",      exp: 16, fee: 750,  days: [1,2,4,5],     start: "10:00", end: "16:00" },
  { id: 7,  name: "Dr. Arun Prakash",   dept: "derma",      exp: 7,  fee: 600,  days: [2,3,5,6],     start: "11:00", end: "17:00" },
  { id: 8,  name: "Dr. Fatima Sheikh",  dept: "ent",        exp: 9,  fee: 550,  days: [1,3,4,6],     start: "09:00", end: "13:00" },
  { id: 9,  name: "Dr. Suresh Babu",    dept: "neuro",      exp: 20, fee: 900,  days: [2,4,5],       start: "10:00", end: "15:00" },
  { id: 10, name: "Dr. Divya Menon",    dept: "cardiology", exp: 6,  fee: 650,  days: [2,4,6],       start: "13:00", end: "17:00" }
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STORAGE_KEY = "citycare.appointments";
const BOOKING_WINDOW_DAYS = 30;

/* ---------- Helpers ---------- */
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const deptName = (id) => DEPARTMENTS.find((d) => d.id === id).name;
const doctorById = (id) => DOCTORS.find((d) => d.id === Number(id));
const money = (n) => "₹" + n.toLocaleString("en-IN");
const initials = (name) => name.replace("Dr. ", "").split(" ").map((w) => w[0]).slice(0, 2).join("");
const formatDate = (iso) => fromISO(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const shortDate = (iso) => fromISO(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

function formatTime(t) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${h % 12 || 12}:${pad(m)} ${suffix}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(message) {
  const t = $("toast");
  t.textContent = message;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2800);
}

/* ---------- Storage ---------- */
function loadAppointments() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveAppointments(list) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
}

/* ---------- Slot logic ---------- */
function timesFor(doc) {
  const out = [];
  let [h, m] = doc.start.split(":").map(Number);
  const [eh, em] = doc.end.split(":").map(Number);
  while (h * 60 + m < eh * 60 + em) {
    out.push(`${pad(h)}:${pad(m)}`);
    m += 30;
    if (m >= 60) { h += 1; m -= 60; }
  }
  return out;
}

// Deterministic "already taken" slots so the demo always looks like a real hospital.
function seededTaken(doc, iso, time) {
  const str = `${doc.id}|${iso}|${time}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  return hash % 100 < 28;
}

function isBooked(doc, iso, time) {
  const mine = loadAppointments().some((a) => a.doctorId === doc.id && a.date === iso && a.time === time);
  return mine || seededTaken(doc, iso, time);
}

function isPast(iso, time) {
  const [h, m] = time.split(":").map(Number);
  const d = fromISO(iso);
  d.setHours(h, m, 0, 0);
  return d.getTime() <= Date.now();
}

function worksOn(doc, iso) {
  return doc.days.includes(fromISO(iso).getDay());
}

function freeTimes(doc, iso) {
  if (!worksOn(doc, iso)) return [];
  return timesFor(doc).filter((t) => !isPast(iso, t) && !isBooked(doc, iso, t));
}

function nextSlot(doc) {
  const today = new Date();
  for (let i = 0; i <= BOOKING_WINDOW_DAYS; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const iso = toISO(d);
    const free = freeTimes(doc, iso);
    if (free.length) return { doctorId: doc.id, date: iso, time: free[0] };
  }
  return null;
}

/* ---------- Render: hero, services, doctors ---------- */
function renderNextSlots() {
  const list = $("nextSlots");
  list.innerHTML = "";
  const upcoming = DOCTORS.map(nextSlot).filter(Boolean)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 4);

  upcoming.forEach((s) => {
    const doc = doctorById(s.doctorId);
    const li = el("li");
    const btn = el("button", "next-btn");
    btn.type = "button";
    const left = el("span");
    left.append(el("strong", "", doc.name), el("small", "", deptName(doc.dept)));
    btn.append(left, el("span", "next-time", `${shortDate(s.date)}, ${formatTime(s.time)}`));
    btn.addEventListener("click", () => prefill(s));
    li.append(btn);
    list.append(li);
  });
}

function renderServices() {
  const grid = $("serviceGrid");
  grid.innerHTML = "";
  DEPARTMENTS.forEach((dep) => {
    const count = DOCTORS.filter((d) => d.dept === dep.id).length;
    const card = el("article", "service");
    card.append(el("h3", "", dep.name), el("p", "", dep.blurb), el("p", "meta", `${count} ${count === 1 ? "doctor" : "doctors"} available`));
    const btn = el("button", "link-btn", `Book in ${dep.name}`);
    btn.type = "button";
    btn.addEventListener("click", () => {
      $("department").value = dep.id;
      onDepartmentChange();
      document.getElementById("book").scrollIntoView();
      $("doctor").focus();
    });
    card.append(btn);
    grid.append(card);
  });
}

function renderDoctors() {
  const q = $("doctorSearch").value.trim().toLowerCase();
  const dep = $("doctorFilter").value;
  const grid = $("doctorGrid");
  grid.innerHTML = "";

  const matches = DOCTORS.filter((d) =>
    (!dep || d.dept === dep) &&
    (!q || d.name.toLowerCase().includes(q) || deptName(d.dept).toLowerCase().includes(q))
  );

  $("doctorCount").textContent = matches.length
    ? `Showing ${matches.length} ${matches.length === 1 ? "doctor" : "doctors"}`
    : "";

  if (!matches.length) {
    grid.append(el("p", "empty", "No doctors match your search. Try a different name or choose All departments."));
    return;
  }

  matches.forEach((doc) => {
    const card = el("article", "doctor");
    const top = el("div", "doc-top");
    const who = el("div");
    who.append(el("h3", "", doc.name), el("p", "spec", deptName(doc.dept)));
    top.append(el("div", "avatar", initials(doc.name)), who);

    const info = el("dl", "doc-info");
    [["Experience", `${doc.exp} years`],
     ["Works on", doc.days.map((d) => DAY_NAMES[d]).join(", ")],
     ["Hours", `${formatTime(doc.start)} – ${formatTime(doc.end)}`],
     ["Fee", money(doc.fee)]].forEach(([k, v]) => info.append(el("dt", "", k), el("dd", "", v)));

    const next = nextSlot(doc);
    const nextBox = el("div", "doc-next");
    if (next) {
      nextBox.append("Next available: ", el("b", "", `${shortDate(next.date)}, ${formatTime(next.time)}`));
    } else {
      nextBox.textContent = "No slots in the next 30 days.";
    }

    const btn = el("button", "btn", "Book appointment");
    btn.type = "button";
    btn.addEventListener("click", () => prefill(next || { doctorId: doc.id }));

    card.append(top, info, nextBox, btn);
    grid.append(card);
  });
}

/* ---------- Booking form ---------- */
const state = { time: "" };

function fillDepartmentOptions() {
  [$("department"), $("doctorFilter")].forEach((sel) => {
    DEPARTMENTS.forEach((d) => sel.append(new Option(d.name, d.id)));
  });
}

function onDepartmentChange() {
  const dep = $("department").value;
  const docSel = $("doctor");
  docSel.innerHTML = "";
  if (!dep) {
    docSel.append(new Option("Select department first", ""));
    docSel.disabled = true;
  } else {
    docSel.append(new Option("Select doctor", ""));
    DOCTORS.filter((d) => d.dept === dep).forEach((d) => docSel.append(new Option(`${d.name} (${money(d.fee)})`, d.id)));
    docSel.disabled = false;
  }
  state.time = "";
  renderSlots();
  updateSummary();
}

function setDateLimits() {
  const today = new Date();
  const max = new Date(today.getFullYear(), today.getMonth(), today.getDate() + BOOKING_WINDOW_DAYS);
  $("date").min = toISO(today);
  $("date").max = toISO(max);
}

function renderSlots() {
  const grid = $("slotGrid");
  const doc = doctorById($("doctor").value);
  const iso = $("date").value;
  grid.innerHTML = "";
  $("dateHint").textContent = "Appointments open for the next 30 days.";

  if (!doc || !iso) {
    grid.append(el("p", "empty", "Select a doctor and date to see available times."));
    return;
  }
  if (!worksOn(doc, iso)) {
    const days = doc.days.map((d) => DAY_NAMES[d]).join(", ");
    $("dateHint").textContent = `${doc.name} is not available on ${DAY_NAMES[fromISO(iso).getDay()]}. Available on: ${days}.`;
    grid.append(el("p", "empty", "Choose another date."));
    return;
  }

  let any = false;
  timesFor(doc).forEach((t) => {
    const unavailable = isPast(iso, t) || isBooked(doc, iso, t);
    if (!unavailable) any = true;
    const b = el("button", "slot", formatTime(t));
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(state.time === t && !unavailable));
    b.disabled = unavailable;
    b.addEventListener("click", () => {
      state.time = t;
      $("timeError").textContent = "";
      renderSlots();
      updateSummary();
    });
    grid.append(b);
  });
  if (!any) grid.append(el("p", "empty", "All slots are taken on this date. Try another day."));
}

function updateSummary() {
  const doc = doctorById($("doctor").value);
  const iso = $("date").value;
  $("sumDoctor").textContent = doc ? doc.name : "Not selected";
  $("sumDept").textContent = $("department").value ? deptName($("department").value) : "Not selected";
  $("sumDate").textContent = iso ? formatDate(iso) : "Not selected";
  $("sumTime").textContent = state.time ? formatTime(state.time) : "Not selected";
  $("sumFee").textContent = doc ? money(doc.fee) : "–";
}

function prefill({ doctorId, date, time }) {
  const doc = doctorById(doctorId);
  $("department").value = doc.dept;
  onDepartmentChange();
  $("doctor").value = doc.id;
  if (date) $("date").value = date;
  state.time = time || "";
  renderSlots();
  updateSummary();
  document.getElementById("book").scrollIntoView();
  $("name").focus({ preventScroll: true });
}

/* ---------- Validation + submit ---------- */
function setError(field, message) {
  const err = $(field + "Error");
  if (err) err.textContent = message;
  const input = $(field);
  const wrap = input && input.closest(".field");
  if (wrap) wrap.classList.toggle("has-error", Boolean(message));
}

function validate() {
  let firstBad = null;
  const fail = (field, msg) => { setError(field, msg); if (!firstBad) firstBad = $(field); return false; };
  const ok = (field) => { setError(field, ""); return true; };

  $("department").value ? ok("department") : fail("department", "Select a department.");
  $("doctor").value ? ok("doctor") : fail("doctor", "Select a doctor.");

  const iso = $("date").value;
  const doc = doctorById($("doctor").value);
  if (!iso) fail("date", "Select a date.");
  else if (iso < $("date").min || iso > $("date").max) fail("date", "Choose a date within the next 30 days.");
  else if (doc && !worksOn(doc, iso)) fail("date", "The doctor is not available on this day.");
  else ok("date");

  if (!state.time) { $("timeError").textContent = "Select a time slot."; if (!firstBad) firstBad = $("slotGrid").querySelector("button:not(:disabled)") || $("date"); }
  else $("timeError").textContent = "";

  $("name").value.trim().length >= 2 ? ok("name") : fail("name", "Enter the patient's full name.");
  /^[6-9]\d{9}$/.test($("phone").value.trim()) ? ok("phone") : fail("phone", "Enter a valid 10-digit mobile number.");

  const email = $("email").value.trim();
  (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ? ok("email") : fail("email", "Enter a valid email address.");

  const age = Number($("age").value);
  ($("age").value !== "" && age >= 0 && age <= 120) ? ok("age") : fail("age", "Enter an age between 0 and 120.");

  if (firstBad) { firstBad.focus(); return false; }
  return true;
}

function makeRef() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "CC-";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function onSubmit(e) {
  e.preventDefault();
  if (!validate()) return;

  const doc = doctorById($("doctor").value);
  const iso = $("date").value;
  if (isBooked(doc, iso, state.time)) {
    toast("That slot was just taken. Please pick another.");
    state.time = "";
    renderSlots(); updateSummary();
    return;
  }

  const appt = {
    ref: makeRef(),
    doctorId: doc.id,
    date: iso,
    time: state.time,
    patient: $("name").value.trim(),
    phone: $("phone").value.trim(),
    email: $("email").value.trim(),
    age: Number($("age").value),
    reason: $("reason").value.trim()
  };
  const list = loadAppointments();
  list.push(appt);
  saveAppointments(list);

  showConfirmation(appt, doc);
  $("bookingForm").reset();
  state.time = "";
  $("department").value = "";
  onDepartmentChange();
  setDateLimits();
  renderAppointments();
  renderNextSlots();
  renderDoctors();
}

function showConfirmation(appt, doc) {
  $("dlgRef").textContent = appt.ref;
  const dl = $("dlgDetails");
  dl.innerHTML = "";
  [["Patient", appt.patient], ["Doctor", doc.name], ["Department", deptName(doc.dept)],
   ["Date", formatDate(appt.date)], ["Time", formatTime(appt.time)], ["Fee", money(doc.fee)]]
    .forEach(([k, v]) => { const row = el("div"); row.append(el("dt", "", k), el("dd", "", v)); dl.append(row); });
  const dlg = $("confirmDialog");
  if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
}

/* ---------- My appointments ---------- */
function renderAppointments() {
  const box = $("appointmentList");
  box.innerHTML = "";
  const list = loadAppointments().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!list.length) {
    box.append(el("p", "empty", "You have no appointments yet. Use the booking form above to schedule one."));
    return;
  }
  list.forEach((a) => {
    const doc = doctorById(a.doctorId);
    const past = isPast(a.date, a.time);
    const card = el("article", "appt");
    const info = el("div");
    const h = el("h3", "", `${doc.name}`);
    h.append(el("span", past ? "badge done" : "badge", past ? "Completed" : "Upcoming"));
    info.append(h,
      el("p", "", `${deptName(doc.dept)} · ${formatDate(a.date)} at ${formatTime(a.time)}`),
      el("p", "", `Patient: ${a.patient} · Reference: ${a.ref}`));
    card.append(info);
    if (!past) {
      const btn = el("button", "cancel", "Cancel appointment");
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (!confirm(`Cancel the appointment with ${doc.name} on ${formatDate(a.date)}?`)) return;
        saveAppointments(loadAppointments().filter((x) => x.ref !== a.ref));
        renderAppointments(); renderSlots(); renderNextSlots(); renderDoctors();
        toast("Appointment cancelled.");
      });
      card.append(btn);
    }
    box.append(card);
  });
}

/* ---------- Init ---------- */
function init() {
  $("factDoctors").textContent = DOCTORS.length;
  $("factDepts").textContent = DEPARTMENTS.length;
  $("year").textContent = new Date().getFullYear();

  fillDepartmentOptions();
  setDateLimits();
  renderNextSlots();
  renderServices();
  renderDoctors();
  renderAppointments();
  updateSummary();

  $("doctorSearch").addEventListener("input", renderDoctors);
  $("doctorFilter").addEventListener("change", renderDoctors);
  $("department").addEventListener("change", onDepartmentChange);
  $("doctor").addEventListener("change", () => { state.time = ""; renderSlots(); updateSummary(); });
  $("date").addEventListener("change", () => { state.time = ""; $("dateError").textContent = ""; renderSlots(); updateSummary(); });
  $("phone").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, ""); });
  $("bookingForm").addEventListener("submit", onSubmit);
  $("dlgClose").addEventListener("click", () => $("confirmDialog").close());

  $("menuBtn").addEventListener("click", (e) => {
    const open = $("nav").classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });
  $("nav").addEventListener("click", (e) => {
    if (e.target.tagName === "A") { $("nav").classList.remove("open"); $("menuBtn").setAttribute("aria-expanded", "false"); }
  });
}

document.addEventListener("DOMContentLoaded", init);
