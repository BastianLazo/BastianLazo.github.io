// Filo Barbería (demo): menú, estado de apertura, reservas por WhatsApp y galería.
(() => {
  "use strict";
  document.documentElement.classList.remove("no-js");

  // Número de WhatsApp del negocio (formato internacional, sin "+" ni espacios).
  const WHATSAPP = (window.DEMO && window.DEMO.whatsapp) || "56912345678";
  const BRAND = (window.DEMO && window.DEMO.brand) || "Filo Barbería";
  const TIMEZONE = "America/Santiago";
  const SLOT_MINUTES = 30;
  // Horario por día de la semana (0 = domingo). null = cerrado.
  const HOURS = {
    0: null,
    1: ["10:00", "20:00"], 2: ["10:00", "20:00"], 3: ["10:00", "20:00"],
    4: ["10:00", "20:00"], 5: ["10:00", "20:00"],
    6: ["10:00", "18:00"],
  };

  const $ = (sel) => document.querySelector(sel);
  const toMinutes = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const pad = (n) => String(n).padStart(2, "0");
  const fromMinutes = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

  // Fecha y hora actuales en Chile, aunque el visitante esté en otro país.
  function chileNow() {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
      }).formatToParts(new Date()).map((p) => [p.type, p.value])
    );
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      day: weekday,
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
  }

  // Menú móvil
  const burger = $("#burger");
  const menu = $("#menu");
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  };
  burger.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });

  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ¿Abierto ahora?
  function updateStatus() {
    const now = chileNow();
    const today = HOURS[now.day];
    const status = $("#status");
    const text = $("#status-text");
    const open = today && now.minutes >= toMinutes(today[0]) && now.minutes < toMinutes(today[1]);
    status.classList.toggle("open", Boolean(open));
    status.classList.toggle("closed", !open);
    if (open) {
      text.textContent = `Abierto ahora · hasta las ${today[1]}`;
    } else {
      // Próxima apertura
      let label = "";
      for (let i = 0; i < 7; i++) {
        const d = (now.day + i) % 7;
        const h = HOURS[d];
        if (!h) continue;
        if (i === 0 && now.minutes >= toMinutes(h[0])) continue;
        const names = ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"];
        label = i === 0 ? `hoy a las ${h[0]}` : i === 1 ? `mañana a las ${h[0]}` : `${names[d]} a las ${h[0]}`;
        break;
      }
      text.textContent = `Cerrado · abrimos ${label}`;
    }
    document.querySelectorAll("#hours tr").forEach((tr) => {
      tr.classList.toggle("today", Number(tr.dataset.day) === now.day);
    });
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  // Reserva: fechas y horas disponibles
  const fecha = $("#fecha");
  const hora = $("#hora");
  const error = $("#form-error");
  const now = chileNow();
  fecha.min = now.date;
  const max = new Date(`${now.date}T12:00:00`);
  max.setDate(max.getDate() + 30);
  fecha.max = max.toISOString().slice(0, 10);

  function dayOf(isoDate) {
    return new Date(`${isoDate}T12:00:00`).getDay();
  }

  function fillSlots() {
    hora.innerHTML = "";
    const value = fecha.value;
    const hours = value ? HOURS[dayOf(value)] : null;
    if (!value) {
      hora.disabled = true;
      hora.add(new Option("Elige primero el día", ""));
      return;
    }
    if (!hours) {
      hora.disabled = true;
      hora.add(new Option("Cerrado ese día", ""));
      error.textContent = "Los domingos estamos cerrados. Elige otro día.";
      return;
    }
    error.textContent = "";
    const current = chileNow();
    const isToday = value === current.date;
    const start = toMinutes(hours[0]);
    const end = toMinutes(hours[1]) - SLOT_MINUTES;
    hora.add(new Option("Elige una hora", ""));
    let count = 0;
    for (let m = start; m <= end; m += SLOT_MINUTES) {
      if (isToday && m <= current.minutes + 30) continue;
      hora.add(new Option(fromMinutes(m), fromMinutes(m)));
      count++;
    }
    hora.disabled = count === 0;
    if (count === 0) {
      hora.innerHTML = "";
      hora.add(new Option("Sin horas disponibles hoy", ""));
    }
  }
  fecha.addEventListener("change", fillSlots);

  const form = $("#form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fields = ["nombre", "servicio", "fecha", "hora"].map((id) => $(`#${id}`));
    let firstInvalid = null;
    fields.forEach((f) => {
      const bad = !f.value.trim();
      f.classList.toggle("invalid", bad);
      f.setAttribute("aria-invalid", String(bad));
      if (bad && !firstInvalid) firstInvalid = f;
    });
    if (firstInvalid) {
      error.textContent = "Completa los campos marcados para reservar.";
      firstInvalid.focus();
      return;
    }
    error.textContent = "";
    const dateText = new Date(`${fecha.value}T12:00:00`).toLocaleDateString("es-CL", {
      weekday: "long", day: "numeric", month: "long",
    });
    const message = [
      `¡Hola, ${BRAND}! Quiero reservar una hora:`,
      `• Nombre: ${$("#nombre").value.trim()}`,
      `• Servicio: ${$("#servicio").value}`,
      `• Barbero: ${$("#barbero").value}`,
      `• Día: ${dateText}`,
      `• Hora: ${hora.value}`,
    ].join("\n");
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  });
  form.addEventListener("input", (e) => {
    if (e.target.value) { e.target.classList.remove("invalid"); e.target.removeAttribute("aria-invalid"); }
  });

  // Galería con imagen ampliada
  const lightbox = $("#lightbox");
  const lbImg = $("#lb-img");
  let lastFocus = null;
  const closeLightbox = () => { lightbox.hidden = true; lastFocus?.focus(); };
  document.querySelectorAll(".g").forEach((btn) => {
    btn.setAttribute("aria-label", `Ampliar: ${btn.querySelector("img").alt}`);
    btn.addEventListener("click", () => {
      lastFocus = btn;
      lbImg.src = btn.dataset.full;
      lbImg.alt = btn.querySelector("img").alt;
      lightbox.hidden = false;
      $("#lb-close").focus();
    });
  });
  $("#lb-close").addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!lightbox.hidden) closeLightbox(); setMenu(false); }
  });

  // Aparición suave de las secciones
  const items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("in"));
  }

  $("#year").textContent = new Date().getFullYear();
})();
