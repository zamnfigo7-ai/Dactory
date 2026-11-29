const AVG_MINUTES_PER_PATIENT = 12;
const CLINIC_WHATSAPP_NUMBER = "201041313066";

const defaultDoctors = [
  {
    id: 1,
    name: "د. أحمد محمود",
    specialty: "باطنة",
    address: "جرجا - شارع المحطة - برج الأطباء",
    phones: "01012345678 / 0934671111",
    checkupPrice: 200,
    followupPrice: 50,
    days: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء"],
    startTime: "17:00",
    endTime: "21:00"
  },
  {
    id: 2,
    name: "د. سارة عبد الرحمن",
    specialty: "أطفال",
    address: "جرجا - ميدان الصينية - عمارة النور",
    phones: "01122334455",
    checkupPrice: 180,
    followupPrice: 40,
    days: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"],
    startTime: "16:00",
    endTime: "20:00"
  },
  {
    id: 3,
    name: "د. كريم حسن",
    specialty: "أسنان",
    address: "جرجا - شارع الحرية - بجوار الصيدلية",
    phones: "01298765432",
    checkupPrice: 250,
    followupPrice: 70,
    days: ["الأحد", "الثلاثاء", "الخميس"],
    startTime: "18:00",
    endTime: "22:00"
  }
];

function safeLoad(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    localStorage.removeItem(key);
    return fallback;
  }
}

let doctors = safeLoad("doktory_doctors_v6", defaultDoctors);
let bookings = safeLoad("doktory_bookings_v6", []);
let currentTurns = safeLoad("doktory_turns_v6", { 1: 1, 2: 1, 3: 1 });
let currentUser = safeLoad("doktory_user_v6", null);
let generatedOtp = "";
let pendingPatient = null;
let selectedDoctor = null;

function format12Hour(time24) {
  if (!time24 || !time24.includes(":")) return time24 || "";
  const [hStr, mStr] = time24.split(":");
  let h = Number(hStr);
  const period = h >= 12 ? "م" : "ص";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${period}`;
}

function getScheduleText(doc) {
  const daysText = Array.isArray(doc.days) && doc.days.length > 0 ? doc.days.join("، ") : "مواعيد مرنة";
  const timeText = doc.startTime && doc.endTime
    ? `من ${format12Hour(doc.startTime)} إلى ${format12Hour(doc.endTime)}`
    : "فترة مسائية";
  return `${daysText} — ${timeText}`;
}

function getBookingSlots(doc) {
  const days = Array.isArray(doc.days) && doc.days.length > 0 ? doc.days.slice(0, 3) : ["اليوم", "غداً"];
  const startLabel = doc.startTime ? format12Hour(doc.startTime) : "5:00 م";
  const endLabel = doc.endTime ? format12Hour(doc.endTime) : "9:00 م";
  return days.map((d) => `${d} (${startLabel} - ${endLabel})`);
}

function switchAuthTab(tab) {
  const patientBox = document.getElementById("patientLoginBox");
  const clinicForm = document.getElementById("clinicLoginForm");
  const patientTab = document.getElementById("authPatientTab");
  const clinicTab = document.getElementById("authClinicTab");

  if (tab === "patient") {
    patientBox.classList.remove("hidden");
    clinicForm.classList.add("hidden");
    patientTab.classList.add("active");
    clinicTab.classList.remove("active");
  } else {
    patientBox.classList.add("hidden");
    clinicForm.classList.remove("hidden");
    patientTab.classList.remove("active");
    clinicTab.classList.add("active");
  }
}

function goToOtpStep() {
  const name = document.getElementById("loginPatientName").value.trim();
  const phone = document.getElementById("loginPatientPhone").value.trim();

  if (!name || !phone) {
    alert("من فضلك اكتب الاسم ورقم الموبايل أولاً");
    return;
  }

  pendingPatient = { name, phone };
  generatedOtp = String(Math.floor(1000 + Math.random() * 9000));

  document.getElementById("patientStep1").classList.add("hidden");
  document.getElementById("patientStep2").classList.remove("hidden");
  document.getElementById("step2PatientInfo").textContent = `${name} (${phone})`;
  document.getElementById("otpRevealBox").textContent =
    "اضغط مشاركة الكود على الواتساب لكي يظهرلك كود التحقق";
  document.getElementById("loginPatientOtp").value = "";
}

function shareOtpOnWhatsapp() {
  if (!pendingPatient || !generatedOtp) return;

  document.getElementById("otpRevealBox").textContent = `كود التحقق الخاص بك: ${generatedOtp}`;

  const message =
    `كود التحقق في تطبيق دكتوري (جرجا)\n` +
    `الاسم: ${pendingPatient.name}\n` +
    `رقم الموبايل: ${pendingPatient.phone}\n` +
    `الكود: ${generatedOtp}`;
  const waUrl = `https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, "_blank");
}

function backToPatientStep1() {
  document.getElementById("patientStep2").classList.add("hidden");
  document.getElementById("patientStep1").classList.remove("hidden");
}

function verifyAndLoginPatient() {
  const enteredOtp = document.getElementById("loginPatientOtp").value.trim();
  if (!pendingPatient) return;

  if (enteredOtp !== generatedOtp) {
    alert("كود التحقق غير صحيح! اضغط مشاركة الكود على الواتساب لإظهار الكود الصحيح.");
    return;
  }

  currentUser = {
    role: "patient",
    name: pendingPatient.name,
    phone: pendingPatient.phone
  };
  localStorage.setItem("doktory_user_v6", JSON.stringify(currentUser));
  initApp();
}

function toggleDayChip(btn) {
  btn.classList.toggle("active");
}

function getSelectedDays() {
  const activeBtns = document.querySelectorAll("#daysSelector .day-chip.active");
  return Array.from(activeBtns).map((b) => b.dataset.day);
}

function switchPatientTab(tabName) {
  const doctorsTabSection = document.getElementById("doctorsTabSection");
  const myCheckupsTabSection = document.getElementById("myCheckupsTabSection");
  const navDoctorsBtn = document.getElementById("navDoctorsBtn");
  const navBookingsBtn = document.getElementById("navBookingsBtn");

  if (tabName === "doctors") {
    doctorsTabSection.classList.remove("hidden");
    myCheckupsTabSection.classList.add("hidden");
    navDoctorsBtn.classList.add("active");
    navBookingsBtn.classList.remove("active");
    renderDoctors();
  } else {
    doctorsTabSection.classList.add("hidden");
    myCheckupsTabSection.classList.remove("hidden");
    navDoctorsBtn.classList.remove("active");
    navBookingsBtn.classList.add("active");
    renderBookings();
  }
}

function logout() {
  currentUser = null;
  pendingPatient = null;
  generatedOtp = "";
  localStorage.removeItem("doktory_user_v6");
  const step1 = document.getElementById("patientStep1");
  const step2 = document.getElementById("patientStep2");
  if (step1 && step2) {
    step1.classList.remove("hidden");
    step2.classList.add("hidden");
  }
  initApp();
}

function initApp() {
  const authSection = document.getElementById("authSection");
  const patientView = document.getElementById("patientView");
  const doctorView = document.getElementById("doctorView");
  const userBar = document.getElementById("userBar");
  const welcomeUserText = document.getElementById("welcomeUserText");

  if (!currentUser) {
    authSection.classList.remove("hidden");
    patientView.classList.add("hidden");
    doctorView.classList.add("hidden");
    userBar.classList.add("hidden");
    return;
  }

  authSection.classList.add("hidden");
  userBar.classList.remove("hidden");

  if (currentUser.role === "patient") {
    welcomeUserText.textContent = "👤 " + currentUser.name;
    patientView.classList.remove("hidden");
    doctorView.classList.add("hidden");
    switchPatientTab("doctors");
    updateBookingsBadge();
  } else {
    welcomeUserText.textContent = "🏥 " + currentUser.name;
    patientView.classList.add("hidden");
    doctorView.classList.remove("hidden");
    renderDoctorDashboard();
  }
}

function updateBookingsBadge() {
  if (!currentUser || currentUser.role !== "patient") return;
  const badgeEl = document.getElementById("bookingsCountBadge");
  if (!badgeEl) return;
  const count = bookings.filter((b) => b.accountPhone === currentUser.phone).length;
  badgeEl.textContent = count;
}

function renderDoctors() {
  const doctorsListEl = document.getElementById("doctorsList");
  const searchInput = document.getElementById("searchInput");
  const specialtyFilter = document.getElementById("specialtyFilter");
  if (!doctorsListEl) return;

  const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const selectedSpec = specialtyFilter ? specialtyFilter.value : "all";

  const filtered = doctors.filter((doc) => {
    const matchesSearch =
      doc.name.toLowerCase().includes(searchTerm) ||
      doc.address.toLowerCase().includes(searchTerm);
    const matchesSpec = selectedSpec === "all" || doc.specialty === selectedSpec;
    return matchesSearch && matchesSpec;
  });

  if (filtered.length === 0) {
    doctorsListEl.innerHTML = '<div class="empty-box">لا يوجد أطباء مطابقون لبحثك حالياً.</div>';
    return;
  }

  doctorsListEl.innerHTML = filtered
    .map(
      (doc) => `
      <div class="doctor-card">
        <div>
          <div class="doc-top">
            <h3>${doc.name}</h3>
            <span class="badge">${doc.specialty}</span>
          </div>
          <div class="doctor-meta">
            <p>📍 ${doc.address}</p>
            <p>📞 ${doc.phones}</p>
            <p>🗓️ ${getScheduleText(doc)}</p>
            <p>💵 الكشف: <strong>${doc.checkupPrice} ج</strong> • الإعادة: <strong>${doc.followupPrice} ج</strong></p>
            <span class="turn-pill">⏱️ الدور الحالي: <strong>#${currentTurns[doc.id] || 1}</strong></span>
          </div>
        </div>
        <button class="btn-primary" onclick="openBookingModal(${doc.id})">احجز موعد</button>
      </div>
    `
    )
    .join("");
}

function openBookingModal(doctorId) {
  selectedDoctor = doctors.find((d) => d.id === doctorId);
  if (!selectedDoctor) return;

  document.getElementById("modalDoctorName").textContent = "حجز عند " + selectedDoctor.name;
  document.getElementById("modalDoctorInfo").textContent =
    selectedDoctor.specialty + " • " + selectedDoctor.address;

  document.getElementById("bookingPatientName").value = currentUser.name;
  document.getElementById("bookingPatientPhone").value = currentUser.phone;
  document.getElementById("visitType").value = "كشف";
  updateModalPrice();

  const slots = getBookingSlots(selectedDoctor);
  const slotSelect = document.getElementById("appointmentTime");
  slotSelect.innerHTML = slots.map((slot) => `<option value="${slot}">${slot}</option>`).join("");

  document.getElementById("bookingModal").classList.remove("hidden");
}

function updateModalPrice() {
  if (!selectedDoctor) return;
  const type = document.getElementById("visitType").value;
  const price = type === "كشف" ? selectedDoctor.checkupPrice : selectedDoctor.followupPrice;
  document.getElementById("modalCalculatedPrice").textContent = "قيمة " + type + ": " + price + " جنيه";
}

function cancelBooking(bookingId) {
  bookings = bookings.filter((b) => b.id !== bookingId);
  localStorage.setItem("doktory_bookings_v6", JSON.stringify(bookings));
  updateBookingsBadge();
  renderBookings();
}

function shareTicketWhatsapp(bookingId) {
  const b = bookings.find((item) => item.id === bookingId);
  if (!b) return;
  const doc = doctors.find((d) => d.id === b.doctorId);
  const addressText = doc ? doc.address : "جرجا";
  const message =
    `تذكرة حجز - دكتوري (جرجا)\n` +
    `العيادة: ${b.doctorName} (${b.specialty})\n` +
    `العنوان: ${addressText}\n` +
    `اسم المريض: ${b.patientName}\n` +
    `رقم الدور: #${b.queueNumber}\n` +
    `النوع: ${b.visitType} (${b.price} جنيه)\n` +
    `الميعاد: ${b.time}`;

  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank");
}

function renderBookings() {
  const bookingsListEl = document.getElementById("bookingsList");
  if (!bookingsListEl || !currentUser) return;

  const myBookings = bookings.filter((b) => b.accountPhone === currentUser.phone);

  if (myBookings.length === 0) {
    bookingsListEl.innerHTML = '<div class="empty-box"><p>لا توجد كشوفات مسجلة في حسابك حتى الآن.</p></div>';
    return;
  }

  bookingsListEl.innerHTML = myBookings
    .map((b) => {
      const currentTurn = currentTurns[b.doctorId] || 1;
      const diff = b.queueNumber - currentTurn;
      const doc = doctors.find((d) => d.id === b.doctorId);
      const addressText = doc ? doc.address : "جرجا";

      let statusText = "";
      let waitHint = "";
      let cardClass = "ticket-card";

      if (diff > 0) {
        const approxMinutes = diff * AVG_MINUTES_PER_PATIENT;
        waitHint = `🕒 وقت الانتظار التقريبي: حوالي ${approxMinutes} دقيقة`;
        if (diff <= 2) {
          cardClass += " near-turn";
          statusText = `🔔 دورك قرب! باقي قدامك ${diff} ${diff === 1 ? "مريض" : "مرضى"} (الدور الحالي #${currentTurn})`;
        } else {
          statusText = `⏳ باقي قدامك ${diff} مرضى (الدور الحالي #${currentTurn})`;
        }
      } else if (diff === 0) {
        cardClass += " near-turn";
        statusText = "🔔 دورك الآن داخل العيادة!";
      } else {
        statusText = "✅ تم المرور على هذا الدور";
      }

      return `
        <div class="${cardClass}">
          <div class="ticket-meta">
            <div class="ticket-header-row">
              <span class="ticket-number">دور #${b.queueNumber}</span>
              <strong>${b.doctorName} (${b.specialty})</strong>
              <span class="visit-tag">${b.visitType} • ${b.price} ج</span>
            </div>
            <p>📍 ${addressText}</p>
            <p>👤 المريض: <strong>${b.patientName}</strong> • 📱 ${b.patientPhone}</p>
            <p>🕒 الميعاد: ${b.time}</p>
            <span class="turn-badge">${statusText}</span>
            ${waitHint ? `<span class="wait-hint">${waitHint}</span>` : ""}
          </div>
          <div class="ticket-actions">
            <button class="btn-share" onclick="shareTicketWhatsapp(${b.id})">مشاركة واتساب</button>
            <button class="btn-print" onclick="window.print()">طباعة التذكرة</button>
            <button class="btn-cancel" onclick="cancelBooking(${b.id})">إلغاء الكشف</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderDoctorDashboard() {
  const doctorId = currentUser.doctorId;
  const doc = doctors.find((d) => d.id === doctorId);
  if (!doc) {
    logout();
    return;
  }

  document.getElementById("clinicHeaderInfo").innerHTML = `
    <strong>${doc.name}</strong> — تخصص: ${doc.specialty}<br>
    📍 ${doc.address} | 📞 ${doc.phones}<br>
    🗓️ المواعيد: ${getScheduleText(doc)} | 💵 الكشف: ${doc.checkupPrice} ج / الإعادة: ${doc.followupPrice} ج
  `;

  const clinicBookings = bookings.filter((b) => b.doctorId === doctorId);
  const checkupsCount = clinicBookings.filter((b) => b.visitType === "كشف").length;
  const followupsCount = clinicBookings.filter((b) => b.visitType === "إعادة كشف").length;
  const totalAmount = clinicBookings.reduce((sum, item) => sum + Number(item.price || 0), 0);

  document.getElementById("clinicStatsRow").innerHTML = `
    <div class="stat-card">
      <span class="stat-label">إجمالي الحجوزات</span>
      <strong class="stat-value">${clinicBookings.length}</strong>
    </div>
    <div class="stat-card">
      <span class="stat-label">كشوفات / إعادات</span>
      <strong class="stat-value">${checkupsCount} / ${followupsCount}</strong>
    </div>
    <div class="stat-card">
      <span class="stat-label">إجمالي متوقع</span>
      <strong class="stat-value">${totalAmount} ج</strong>
    </div>
  `;

  const currentTurn = currentTurns[doctorId] || 1;
  document.getElementById("currentTurnDisplay").textContent = "#" + currentTurn;

  const listEl = document.getElementById("clinicBookingsList");

  if (clinicBookings.length === 0) {
    listEl.innerHTML = '<div class="empty-box">لا يوجد مرضى مسجلون في عيادتك حتى الآن.</div>';
    return;
  }

  listEl.innerHTML = clinicBookings
    .map(
      (b) => `
      <div class="clinic-row-item">
        <div>
          <strong>دور #${b.queueNumber} — الكشف باسم: ${b.patientName}</strong>
          <span class="visit-tag">${b.visitType} (${b.price} ج)</span>
          <p>📱 ${b.patientPhone} • 🕒 ${b.time}</p>
        </div>
      </div>
    `
    )
    .join("");
}

function prevPatientTurn() {
  const doctorId = currentUser.doctorId;
  const current = currentTurns[doctorId] || 1;
  if (current <= 1) return;
  currentTurns[doctorId] = current - 1;
  localStorage.setItem("doktory_turns_v6", JSON.stringify(currentTurns));
  renderDoctorDashboard();
}

function nextPatientTurn() {
  const doctorId = currentUser.doctorId;
  currentTurns[doctorId] = (currentTurns[doctorId] || 1) + 1;
  localStorage.setItem("doktory_turns_v6", JSON.stringify(currentTurns));
  renderDoctorDashboard();
}

function skipPatientTurn() {
  const doctorId = currentUser.doctorId;
  currentTurns[doctorId] = (currentTurns[doctorId] || 1) + 1;
  localStorage.setItem("doktory_turns_v6", JSON.stringify(currentTurns));
  renderDoctorDashboard();
}

function resetPatientTurn() {
  const doctorId = currentUser.doctorId;
  currentTurns[doctorId] = 1;
  localStorage.setItem("doktory_turns_v6", JSON.stringify(currentTurns));
  renderDoctorDashboard();
}

document.addEventListener("DOMContentLoaded", () => {
  const clinicLoginForm = document.getElementById("clinicLoginForm");
  if (clinicLoginForm) {
    clinicLoginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("clinicDocName").value.trim();
      const specialty = document.getElementById("clinicDocSpecialty").value;
      const address = document.getElementById("clinicDocAddress").value.trim();
      const phones = document.getElementById("clinicDocPhones").value.trim();
      const checkupPrice = Number(document.getElementById("clinicCheckupPrice").value);
      const followupPrice = Number(document.getElementById("clinicFollowupPrice").value);
      const startTime = document.getElementById("clinicStartTime").value;
      const endTime = document.getElementById("clinicEndTime").value;
      const days = getSelectedDays();

      if (days.length === 0) {
        alert("من فضلك اختر يوم عمل واحد على الأقل من أيام الأسبوع");
        return;
      }

      let doc = doctors.find((d) => d.name === name);
      if (!doc) {
        doc = {
          id: Date.now(),
          name,
          specialty,
          address,
          phones,
          checkupPrice,
          followupPrice,
          days,
          startTime,
          endTime
        };
        doctors.push(doc);
        currentTurns[doc.id] = 1;
      } else {
        doc.specialty = specialty;
        doc.address = address;
        doc.phones = phones;
        doc.checkupPrice = checkupPrice;
        doc.followupPrice = followupPrice;
        doc.days = days;
        doc.startTime = startTime;
        doc.endTime = endTime;
      }

      localStorage.setItem("doktory_doctors_v6", JSON.stringify(doctors));
      localStorage.setItem("doktory_turns_v6", JSON.stringify(currentTurns));

      currentUser = { role: "clinic", doctorId: doc.id, name: doc.name };
      localStorage.setItem("doktory_user_v6", JSON.stringify(currentUser));
      initApp();
    });
  }

  const closeModalBtn = document.getElementById("closeModal");
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", () => {
      document.getElementById("bookingModal").classList.add("hidden");
    });
  }

  const bookingForm = document.getElementById("bookingForm");
  if (bookingForm) {
    bookingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const patientName = document.getElementById("bookingPatientName").value.trim();
      const patientPhone = document.getElementById("bookingPatientPhone").value.trim();
      const visitType = document.getElementById("visitType").value;
      const time = document.getElementById("appointmentTime").value;
      const price = visitType === "كشف" ? selectedDoctor.checkupPrice : selectedDoctor.followupPrice;

      const docBookings = bookings.filter((b) => b.doctorId === selectedDoctor.id);
      const queueNumber = docBookings.length > 0 ? Math.max(...docBookings.map((b) => b.queueNumber)) + 1 : 1;

      const newBooking = {
        id: Date.now(),
        accountPhone: currentUser.phone,
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        specialty: selectedDoctor.specialty,
        patientName,
        patientPhone,
        visitType,
        price,
        time,
        queueNumber
      };

      bookings.push(newBooking);
      localStorage.setItem("doktory_bookings_v6", JSON.stringify(bookings));

      document.getElementById("bookingModal").classList.add("hidden");
      updateBookingsBadge();
      switchPatientTab("bookings");
    });
  }

  const searchInput = document.getElementById("searchInput");
  const specialtyFilter = document.getElementById("specialtyFilter");
  if (searchInput) searchInput.addEventListener("input", renderDoctors);
  if (specialtyFilter) specialtyFilter.addEventListener("change", renderDoctors);

  initApp();
});