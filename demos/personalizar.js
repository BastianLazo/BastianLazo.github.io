// Personaliza una demo con el nombre y el WhatsApp de un negocio, desde la URL:
//   ?negocio=Barbería%20El%20Chino&wsp=56912345678
// Así se le puede enviar a un posible cliente "cómo se vería su sitio".
// Se carga antes de main.js, que usa window.DEMO para el nombre y el número de WhatsApp.
(() => {
  "use strict";
  const script = document.currentScript;
  const BRAND = script.dataset.brand;              // nombre de la demo, p. ej. "Filo Barbería"
  const ALIASES = (script.dataset.aliases || "").split("|").filter(Boolean); // formas cortas, p. ej. "Filo"
  const RUBRO = script.dataset.rubro || "tu demo"; // "la barbería", "el restorán"
  const MY_WHATSAPP = "56992249556";              // WhatsApp de Bastián Lazo

  const params = new URLSearchParams(location.search);
  const name = (params.get("negocio") || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  let wsp = (params.get("wsp") || "").replace(/\D/g, "");
  if (/^9\d{8}$/.test(wsp)) wsp = `56${wsp}`;     // celular chileno escrito sin el 56
  if (!/^\d{8,15}$/.test(wsp)) wsp = "";

  window.DEMO = { brand: name || BRAND, whatsapp: wsp || null, personalized: Boolean(name) };

  const myWhatsApp = (text) => `https://wa.me/${MY_WHATSAPP}?text=${encodeURIComponent(text)}`;
  const bar = document.querySelector(".demo-bar");

  if (!name) {
    const link = bar && bar.querySelector("[data-contact]");
    if (link) link.href = myWhatsApp(`Hola Bastián, vi tu demo de ${RUBRO} y quiero una página así para mi negocio.`);
    return;
  }

  // Franja superior: propuesta para el negocio, con contacto directo.
  if (bar) {
    bar.textContent = "";
    const strong = document.createElement("strong");
    strong.textContent = `Propuesta de diseño para ${name}`;
    const by = document.createElement("a");
    by.href = "https://bastianlazo.github.io";
    by.target = "_blank";
    by.rel = "noopener";
    by.textContent = "Bastián Lazo";
    const contact = document.createElement("a");
    contact.href = myWhatsApp(`Hola Bastián, vi la propuesta de página web para ${name} y me interesa.`);
    contact.target = "_blank";
    contact.rel = "noopener";
    contact.textContent = "Conversemos por WhatsApp";
    bar.append(strong, " · Diseño y desarrollo: ", by, " · ¿Te gusta? ", contact);
  }

  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const replacements = [
    [new RegExp(escape(BRAND), "g"), name],
    ...ALIASES.map((a) => [new RegExp(`(^|[^\\p{L}@])${escape(a)}(?![\\p{L}])`, "gu"), `$1${name}`]),
    [new RegExp(`@${escape(BRAND.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""))}`, "g"), `@${slug}`],
    [/Sitio de demostración(:? el negocio, los precios y las opiniones son ficticios)?/g, "Propuesta de diseño: precios, fotos y opiniones de ejemplo"],
  ];
  const swap = (text) => replacements.reduce((t, [re, to]) => t.replace(re, to), text);

  document.title = swap(document.title);

  // Logos: se reemplaza el logotipo de la demo por el nombre del negocio.
  document.querySelectorAll(".logo").forEach((logo) => {
    const mark = logo.querySelector(".logo-mark");
    if (mark) {
      mark.textContent = name.charAt(0).toUpperCase();
      const label = mark.nextElementSibling;
      if (label) label.textContent = name.toUpperCase();
    } else {
      logo.textContent = name;
    }
    if (name.length > 20) logo.classList.add("logo-long");
    if (logo.hasAttribute("aria-label")) logo.setAttribute("aria-label", `${name}, inicio`);
  });

  // Textos y atributos del resto de la página.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (bar && bar.contains(node)) continue;
    const next = swap(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  document.querySelectorAll("[title], [aria-label], [alt]").forEach((el) => {
    for (const attr of ["title", "aria-label", "alt"]) {
      const value = el.getAttribute(attr);
      if (value) el.setAttribute(attr, swap(value));
    }
  });
})();
