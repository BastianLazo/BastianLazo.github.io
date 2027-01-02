// Brasa & Sal (demo): menú, carta con filtros, estado de apertura y reservas por WhatsApp.
(() => {
  "use strict";
  document.documentElement.classList.remove("no-js");

  // Número de WhatsApp del negocio (formato internacional, sin "+" ni espacios).
  const WHATSAPP = (window.DEMO && window.DEMO.whatsapp) || "56987654321";
  const BRAND = (window.DEMO && window.DEMO.brand) || "Brasa & Sal";
  const TIMEZONE = "America/Santiago";
  const SLOT_MINUTES = 30;
  // Turnos por día de la semana (0 = domingo). La última reserva es 1 hora antes del cierre de cada turno.
  const HOURS = {
    0: [["13:00", "17:00"]],
    1: [],
    2: [["13:00", "16:00"], ["19:30", "23:30"]],
    3: [["13:00", "16:00"], ["19:30", "23:30"]],
    4: [["13:00", "16:00"], ["19:30", "23:30"]],
    5: [["13:00", "16:00"], ["19:30", "23:30"]],
    6: [["13:00", "16:00"], ["19:30", "23:30"]],
  };
  const LAST_BOOKING_BEFORE_CLOSE = 60;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const toMinutes = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const pad = (n) => String(n).padStart(2, "0");
  const fromMinutes = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const openWhatsApp = (text) => window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`, "_blank", "noopener");

  function chileNow() {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
      }).formatToParts(new Date()).map((p) => [p.type, p.value])
    );
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday),
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
  }

  // Menú móvil y barra superior
  const burger = $("#burger");
  const menu = $("#menu");
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  };
  burger.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ¿Abierto ahora?
  const DAY_NAMES = ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"];
  function updateStatus() {
    const now = chileNow();
    const status = $("#status");
    const text = $("#status-text");
    const current = HOURS[now.day].find(([a, b]) => now.minutes >= toMinutes(a) && now.minutes < toMinutes(b));
    status.classList.toggle("open", Boolean(current));
    status.classList.toggle("closed", !current);
    if (current) {
      text.textContent = `Abierto ahora · hasta las ${current[1]}`;
    } else {
      let label = "pronto";
      search: for (let i = 0; i < 8; i++) {
        const d = (now.day + i) % 7;
        for (const [a] of HOURS[d]) {
          if (i === 0 && toMinutes(a) <= now.minutes) continue;
          label = i === 0 ? `hoy a las ${a}` : i === 1 ? `mañana a las ${a}` : `${DAY_NAMES[d]} a las ${a}`;
          break search;
        }
      }
      text.textContent = `Cerrado · abrimos ${label}`;
    }
    $$("#hours tr").forEach((tr) => tr.classList.toggle("today", Number(tr.dataset.day) === now.day));
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  // Carta: secciones y filtros
  const tabs = $$(".tabs button");
  const dishes = $$(".dish");
  const veg = $("#f-veg");
  const sg = $("#f-sg");
  const empty = $("#menu-empty");
  let category = "todo";
  function applyMenu() {
    let visible = 0;
    dishes.forEach((d) => {
      const tags = d.dataset.tags.split(" ");
      const show = (category === "todo" || d.dataset.cat === category)
        && (!veg.checked || tags.includes("veg"))
        && (!sg.checked || tags.includes("sg"));
      d.hidden = !show;
      if (show) visible++;
    });
    empty.hidden = visible > 0;
  }
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    category = tab.dataset.cat;
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    applyMenu();
  }));
  [veg, sg].forEach((el) => el.addEventListener("change", applyMenu));

  // Reserva: horas según el día y el turno
  const fecha = $("#fecha");
  const hora = $("#hora");
  const error = $("#form-error");
  const today = chileNow();
  fecha.min = today.date;
  const max = new Date(`${today.date}T12:00:00`);
  max.setDate(max.getDate() + 60);
  fecha.max = max.toISOString().slice(0, 10);

  function fillSlots() {
    hora.innerHTML = "";
    if (!fecha.value) {
      hora.disabled = true;
      hora.add(new Option("Elige primero el día", ""));
      return;
    }
    const turns = HOURS[new Date(`${fecha.value}T12:00:00`).getDay()];
    if (!turns.length) {
      hora.disabled = true;
      hora.add(new Option("Cerrado ese día", ""));
      error.textContent = "Los lunes estamos cerrados. Elige otro día.";
      return;
    }
    error.textContent = "";
    const now = chileNow();
    const isToday = fecha.value === now.date;
    hora.add(new Option("Elige una hora", ""));
    let count = 0;
    turns.forEach(([a, b], i) => {
      const group = document.createElement("optgroup");
      group.label = toMinutes(a) < 17 * 60 ? "Almuerzo" : "Cena";
      for (let m = toMinutes(a); m <= toMinutes(b) - LAST_BOOKING_BEFORE_CLOSE; m += SLOT_MINUTES) {
        if (isToday && m <= now.minutes + 60) continue;
        group.appendChild(new Option(fromMinutes(m), fromMinutes(m)));
        count++;
      }
      if (group.children.length) hora.appendChild(group);
    });
    hora.disabled = count === 0;
    if (!count) {
      hora.innerHTML = "";
      hora.add(new Option("Sin horas disponibles hoy", ""));
    }
  }
  fecha.addEventListener("change", fillSlots);

  $("#form").addEventListener("submit", (e) => {
    e.preventDefault();
    const required = ["nombre", "personas", "fecha", "hora"].map((id) => $(`#${id}`));
    let first = null;
    required.forEach((f) => {
      const bad = !f.value.trim();
      f.classList.toggle("invalid", bad);
      f.setAttribute("aria-invalid", String(bad));
      if (bad && !first) first = f;
    });
    if (first) {
      error.textContent = "Completa los campos marcados para reservar.";
      first.focus();
      return;
    }
    error.textContent = "";
    const dateText = new Date(`${fecha.value}T12:00:00`).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
    const people = $("#personas").value === "9+" ? "9 o más (grupo)" : $("#personas").value;
    const lines = [
      `¡Hola, ${BRAND}! Quiero reservar una mesa:`,
      `• Nombre: ${$("#nombre").value.trim()}`,
      `• Personas: ${people}`,
      `• Día: ${dateText}`,
      `• Hora: ${hora.value}`,
    ];
    if ($("#ocasion").value) lines.push(`• Ocasión: ${$("#ocasion").value}`);
    if ($("#terraza").checked) lines.push("• Prefiero terraza, si hay disponibilidad");
    openWhatsApp(lines.join("\n"));
  });
  $("#form").addEventListener("input", (e) => {
    if (e.target.value) { e.target.classList.remove("invalid"); e.target.removeAttribute("aria-invalid"); }
  });

  $("#takeaway").addEventListener("click", (e) => {
    e.preventDefault();
    openWhatsApp(`¡Hola, ${BRAND}! Quiero hacer un pedido para retirar:\n• `);
  });
  $("#events-btn").addEventListener("click", (e) => {
    e.preventDefault();
    openWhatsApp(`¡Hola, ${BRAND}! Quiero cotizar un evento:\n• Tipo de evento: \n• Fecha aproximada: \n• Cantidad de personas: `);
  });

  // Aparición suave
  const items = $$(".reveal");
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
