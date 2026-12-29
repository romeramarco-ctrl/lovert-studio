(function () {
  /* Lovert Studio · main.js
     JavaScript clásico (sin módulos) para que funcione igual abriendo el archivo
     directamente o desde el servidor local. El contenido está en el HTML: este
     archivo solo añade interacción. Cada función va aislada con safe(). */
  "use strict";

  var BRAND = window.__BRAND__ || {};
  var doc = document;
  var root = doc.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  // Móvil y tableta: el scroll es solo del navegador; ver «Movimiento en pantallas táctiles»
  var touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  if (touch) root.classList.add("touch");
  // Se mira una vez al cargar: una consulta de alto en CSS saltaría al esconderse la barra de Safari
  if (touch && window.innerHeight < 610) root.classList.add("bajo");
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var hasGsap = !!(gsap && ST);

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function clamp01(n) { return Math.max(0, Math.min(1, n)); }
  function safe(fn, name) {
    try { fn(); } catch (err) { console.warn("[" + name + "]", err); }
  }
  function onScrollFrame(cb) {
    var ticking = false;
    function run() { ticking = false; cb(); }
    function request() { if (!ticking) { ticking = true; window.requestAnimationFrame(run); } }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request, { passive: true });
    cb();
  }

  /* ---------- Avisos breves ---------- */
  var toastTimer = null;
  function toast(message) {
    var el = $("[data-toast]");
    if (!el) return;
    el.textContent = message;
    el.classList.remove("is-on");
    void el.offsetWidth;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 3200);
  }

  /* ---------- Correo centralizado ---------- */
  function initEmail() {
    if (!BRAND.email) return;
    $$("[data-email-link]").forEach(function (a) {
      a.href = "mailto:" + BRAND.email;
      a.textContent = BRAND.email;
    });
  }

  function initYear() {
    var year = String(new Date().getFullYear());
    $$("[data-year]").forEach(function (el) { el.textContent = year; });
  }

  /* ---------- Cabecera: fondo al bajar, se oculta al bajar y vuelve al subir ---------- */
  function initHeader() {
    var header = $("[data-header]");
    if (!header) return;
    var lastY = window.scrollY;
    function flag(name, on) { if (header.classList.contains(name) !== on) header.classList.toggle(name, on); }
    onScrollFrame(function () {
      var y = window.scrollY;
      var delta = y - lastY;
      flag("is-scrolled", y > 24);
      if (root.classList.contains("menu-open") || y < 400) flag("is-hidden", false);
      else if (delta > 6) flag("is-hidden", true);
      else if (delta < -6) flag("is-hidden", false);
      lastY = y;
    });
    header.addEventListener("focusin", function () { header.classList.remove("is-hidden"); });
    // Tinta o crema según el color de la sección que queda debajo
    if (!("IntersectionObserver" in window)) return;
    var under = [];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var at = under.indexOf(e.target);
        if (e.isIntersecting && at < 0) under.push(e.target);
        if (!e.isIntersecting && at >= 0) under.splice(at, 1);
      });
      flag("is-claro", under.length > 0);
    }, { rootMargin: "-5% 0px -94% 0px" });
    $$(".services, .projects, .budget, .studio-strip, .faq").forEach(function (el) { io.observe(el); });
  }

  /* ---------- Menú móvil con foco atrapado y Escape ---------- */
  function initMenu() {
    var btn = $("[data-menu-toggle]");
    var menu = $("[data-mobile-menu]");
    if (!btn || !menu) return;
    var label = $(".menu-toggle-label", btn);
    var closeTimer = null;

    function isOpen() { return btn.getAttribute("aria-expanded") === "true"; }
    function open() {
      clearTimeout(closeTimer);
      menu.hidden = false;
      void menu.offsetWidth;
      root.classList.add("menu-open");
      btn.setAttribute("aria-expanded", "true");
      if (label) label.textContent = "Cerrar";
      var first = $("a", menu);
      setTimeout(function () { if (first) first.focus({ preventScroll: true }); }, 80);
    }
    function close(returnFocus) {
      root.classList.remove("menu-open");
      btn.setAttribute("aria-expanded", "false");
      if (label) label.textContent = "Menú";
      closeTimer = setTimeout(function () { if (!isOpen()) menu.hidden = true; }, 600);
      if (returnFocus) btn.focus();
    }

    btn.addEventListener("click", function () { if (isOpen()) close(false); else open(); });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) close(false); });
    doc.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "Escape") { e.preventDefault(); close(true); return; }
      if (e.key !== "Tab") return;
      var items = [btn].concat($$("a, button", menu));
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    var desktop = window.matchMedia("(min-width: 961px)");
    var onChange = function (e) { if (e.matches && isOpen()) close(false); };
    if (desktop.addEventListener) desktop.addEventListener("change", onChange);
    else if (desktop.addListener) desktop.addListener(onChange);
  }

  /* ---------- Enlace activo según la sección visible ---------- */
  function initScrollSpy() {
    if (!("IntersectionObserver" in window)) return;
    var links = $$('.main-nav a[href^="#"]');
    var map = new Map();
    links.forEach(function (a) {
      var section = $(a.getAttribute("href"));
      if (section) map.set(section, a);
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = map.get(entry.target);
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach(function (l) { l.removeAttribute("aria-current"); });
          link.setAttribute("aria-current", "true");
        } else if (link.hasAttribute("aria-current")) {
          link.removeAttribute("aria-current");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    map.forEach(function (_link, section) { io.observe(section); });
  }

  /* ---------- Aparición al hacer scroll (umbral bajo + red de seguridad) ---------- */
  function initReveal() {
    var items = $$(".reveal");
    if (!items.length) return;
    function show(el) { el.classList.add("is-visible"); }
    if (!("IntersectionObserver" in window)) { items.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { show(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -6% 0px" });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () {
      items.forEach(function (el) {
        if (!el.classList.contains("is-visible") && el.getBoundingClientRect().top < window.innerHeight) show(el);
      });
    }, 6000);
    window.addEventListener("beforeprint", function () { items.forEach(show); });
  }

  /* ---------- Cota: mide la pantalla del visitante en tiempo real ---------- */
  function initCota() {
    var cota = $("[data-cota]");
    var w = $("[data-cota-w]");
    var h = $("[data-cota-h]");
    if (!cota || !w || !h) return;
    var timer = null;
    function update() {
      w.textContent = String(window.innerWidth);
      h.textContent = String(window.innerHeight);
    }
    update();
    var lastW = window.innerWidth;
    window.addEventListener("resize", function () {
      // Al bajar, la barra de Safari cambia el alto: en táctil solo cuenta si cambia el ancho (giro)
      if (touch && window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      update();
      cota.classList.add("is-measuring");
      clearTimeout(timer);
      timer = setTimeout(function () { cota.classList.remove("is-measuring"); }, 700);
    }, { passive: true });
  }

  /* ---------- Proceso en vertical: línea de progreso y paso activo ---------- */
  function initProcessVertical() {
    var section = $("[data-process]");
    var list = $("[data-process-steps]");
    if (!section || !list) return;
    var steps = $$("[data-process-step]", list);
    var current = -1;
    if (touch && "IntersectionObserver" in window) {
      // Sin medir en cada fotograma: el navegador avisa cuando un paso cruza la línea del 60 %
      var reached = steps.map(function () { return false; });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { reached[steps.indexOf(e.target)] = e.isIntersecting || e.boundingClientRect.top < 0; });
        var last = reached.lastIndexOf(true);
        if (last === current) return;
        current = last;
        var step = steps[Math.max(last, 0)];
        var rail = last < 0 ? 0 : last === steps.length - 1 ? 1 : (step.offsetTop + step.offsetHeight * 0.5) / Math.max(list.offsetHeight, 1);
        list.style.setProperty("--rail", rail.toFixed(4));
        steps.forEach(function (s, n) {
          s.classList.toggle("is-active", n === last);
          s.classList.toggle("is-past", n < last);
        });
      }, { rootMargin: "0px 0px -40% 0px" });
      steps.forEach(function (s) { io.observe(s); });
      return;
    }
    onScrollFrame(function () {
      if (section.classList.contains("is-horizontal")) { current = -1; return; }
      var rect = list.getBoundingClientRect();
      var mid = window.innerHeight * 0.6;
      list.style.setProperty("--rail", clamp01((mid - rect.top) / Math.max(rect.height, 1)).toFixed(4));
      var active = -1;
      steps.forEach(function (step, n) { if (step.getBoundingClientRect().top < mid) active = n; });
      if (active === current) return;
      current = active;
      steps.forEach(function (step, n) {
        step.classList.toggle("is-active", n === active);
        step.classList.toggle("is-past", n < active);
      });
    });
  }

  /* ---------- Proyectos: visor con teclado, flechas y gesto táctil ---------- */
  function initProjects() {
    var dialog = $("[data-lightbox]");
    var cards = $$("[data-project]");
    if (!dialog || !cards.length) return;

    if (typeof dialog.showModal !== "function") {
      cards.forEach(function (card) {
        card.addEventListener("click", function () { window.open(card.getAttribute("data-src"), "_blank", "noopener"); });
      });
      return;
    }

    var img = $("[data-lightbox-img]", dialog);
    var title = $("[data-lightbox-title]", dialog);
    var sector = $("[data-lightbox-sector]", dialog);
    var text = $("[data-lightbox-text]", dialog);
    var index = $("[data-lightbox-index]", dialog);
    var total = $("[data-lightbox-total]", dialog);
    var figure = $("[data-lightbox-figure]", dialog);
    var currentIndex = 0;
    var lastTrigger = null;

    if (total) total.textContent = pad(cards.length);

    // Precarga de las imágenes grandes al pasar por encima
    cards.forEach(function (card) {
      card.addEventListener("pointerenter", function () {
        var pre = new Image();
        pre.src = card.getAttribute("data-src");
      }, { once: true });
    });

    function render(i) {
      currentIndex = (i + cards.length) % cards.length;
      var card = cards[currentIndex];
      img.classList.add("is-loading");
      img.onload = function () { img.classList.remove("is-loading"); };
      img.src = card.getAttribute("data-src");
      img.alt = card.getAttribute("data-alt") || "";
      if (img.complete) img.classList.remove("is-loading");
      title.textContent = card.getAttribute("data-title") || "";
      sector.textContent = card.getAttribute("data-sector") || "";
      text.textContent = card.getAttribute("data-text") || "";
      index.textContent = pad(currentIndex + 1);
    }
    function openAt(i, trigger) {
      lastTrigger = trigger || null;
      render(i);
      dialog.showModal();
      root.classList.add("dialog-open");
    }

    cards.forEach(function (card, i) {
      card.addEventListener("click", function () { openAt(i, card); });
    });
    $("[data-lightbox-prev]", dialog).addEventListener("click", function () { render(currentIndex - 1); });
    $("[data-lightbox-next]", dialog).addEventListener("click", function () { render(currentIndex + 1); });
    $("[data-lightbox-close]", dialog).addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); render(currentIndex - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); render(currentIndex + 1); }
    });
    dialog.addEventListener("close", function () {
      root.classList.remove("dialog-open");
      if (lastTrigger) lastTrigger.focus({ preventScroll: true });
    });

    var startX = null;
    figure.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    figure.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) render(currentIndex + (dx < 0 ? 1 : -1));
      startX = null;
    }, { passive: true });
  }

  /* ---------- Etiqueta «Ver» que sigue al puntero sobre los proyectos ---------- */
  function initViewCursor() {
    var bubble = $("[data-view-cursor]");
    var grid = $(".project-grid");
    if (!bubble || !grid || !finePointer) return;
    root.classList.add("has-view-cursor");
    grid.addEventListener("mousemove", function (e) {
      bubble.style.transform = "translate3d(" + e.clientX + "px," + e.clientY + "px,0)";
    });
    grid.addEventListener("mouseover", function (e) {
      if (e.target.closest("[data-project]")) bubble.classList.add("is-on");
    });
    grid.addEventListener("mouseout", function (e) {
      var to = e.relatedTarget;
      if (!to || !to.closest || !to.closest("[data-project]")) bubble.classList.remove("is-on");
    });
    window.addEventListener("scroll", function () { bubble.classList.remove("is-on"); }, { passive: true });
  }

  /* ---------- Los servicios rellenan el formulario ---------- */
  function initPrefill() {
    $$("[data-service]").forEach(function (a) {
      a.addEventListener("click", function () {
        var service = a.getAttribute("data-service");
        var box = $$('input[name="servicios"]').filter(function (el) { return el.value === service; })[0];
        if (box) box.checked = true;
        toast("Hemos marcado «" + service + "» en el formulario");
      });
    });
  }

  /* ---------- Tarifas: las webs dibujadas son pestañas; solo se ve la ficha de la elegida ---------- */
  var planChange = null; // lo define motionPlans para animar el cambio

  function activatePlan(key, focus) {
    var tabs = $$("[data-plan-tab]");
    var stage = $("[data-plans-stage]");
    var next = -1, prev = -1;
    tabs.forEach(function (t, n) {
      if (t.getAttribute("data-plan-tab") === key) next = n;
      if (t.getAttribute("aria-selected") === "true") prev = n;
    });
    if (next < 0) return;
    tabs.forEach(function (t, n) {
      t.setAttribute("aria-selected", n === next ? "true" : "false");
      t.tabIndex = n === next ? 0 : -1;
    });
    $$("[data-plan-panel]").forEach(function (p) { p.classList.toggle("is-active", p.getAttribute("data-plan-panel") === key); });
    if (stage) stage.style.setProperty("--n", next);
    if (focus) tabs[next].focus();
    if (next !== prev && planChange) planChange($('[data-plan-panel="' + key + '"]'), next > prev ? 1 : -1);
  }

  function initPlans() {
    var tabs = $$("[data-plan-tab]");
    if (!tabs.length) return;
    if (!hasGsap) $("[data-plans-stage]").classList.add("is-built");
    tabs.forEach(function (tab, n) {
      tab.addEventListener("click", function () { activatePlan(tab.getAttribute("data-plan-tab")); });
      tab.addEventListener("keydown", function (e) {
        var to = { ArrowRight: n + 1, ArrowDown: n + 1, ArrowLeft: n - 1, ArrowUp: n - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        activatePlan(tabs[(to + tabs.length) % tabs.length].getAttribute("data-plan-tab"), true);
      });
    });
  }

  // Muestra en el formulario la modalidad marcada, con su dibujo y sus precios
  function priceText(radio) {
    var setup = radio.getAttribute("data-setup");
    return setup ? "desde " + setup + " € + desde " + radio.getAttribute("data-month") + " €/mes, IVA incluido" : "";
  }
  function showPick() {
    var radio = $('input[name="modalidad"]:checked');
    var box = $("[data-plan-pick]");
    if (!radio || !box) return;
    var key = radio.getAttribute("data-key");
    var figure = $("[data-plan-pick-fz]", box);
    var link = $("[data-plan-pick-link]", box);
    var drawing = $('[data-plan-tab="' + key + '"] .fz-obra');
    box.hidden = !key;
    if (!key) return;
    $("[data-plan-pick-name]", box).textContent = radio.value;
    $("[data-plan-pick-price]", box).textContent = priceText(radio) || "Estudiamos tu caso y preparamos una propuesta propia.";
    if (figure) {
      figure.textContent = "";
      if (drawing) figure.appendChild(drawing.cloneNode(true));
    }
    link.hidden = !drawing;
    link.setAttribute("data-plan-show", key);
  }
  function initPlanForm() {
    var form = $("[data-contact-form]");
    if (!form) return;
    $$("[data-plan]").forEach(function (a) {
      a.addEventListener("click", function () {
        var radio = $('input[name="modalidad"][data-key="' + a.getAttribute("data-plan") + '"]', form);
        var kind = $('input[name="tipo"][value="' + a.getAttribute("data-tipo") + '"]', form);
        var success = $("[data-form-success]");
        if (!radio) return;
        radio.checked = true;
        if (kind) kind.checked = true;
        // Si ya había una solicitud preparada, vuelve a mostrar el formulario
        if (form.hidden) { form.hidden = false; if (success) success.hidden = true; }
        showPick();
      });
    });
    form.addEventListener("change", function (e) { if (e.target.name === "modalidad") showPick(); });
    form.addEventListener("reset", function () { setTimeout(showPick, 0); });
    var link = $("[data-plan-pick-link]");
    if (link) link.addEventListener("click", function () { activatePlan(link.getAttribute("data-plan-show")); });
    showPick(); // el navegador puede conservar la selección al recargar
  }

  /* ---------- Preguntas: solo una abierta a la vez ---------- */
  function initFaq() {
    var items = $$("[data-faq] details");
    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        items.forEach(function (other) { if (other !== item) other.open = false; });
      });
    });
  }

  /* ---------- Formulario de contacto ---------- */
  function initForm() {
    var form = $("[data-contact-form]");
    if (!form) return;
    var email = BRAND.email || "romeramarco@gmail.com";
    var status = $("[data-form-status]", form);
    var success = $("[data-form-success]");
    var summary = $("[data-summary]");
    var mailto = $("[data-mailto]");
    var message = $("#f-mensaje");
    var counter = $("[data-count]");
    var lastBody = "";

    var rules = {
      nombre: function (v) { return v.trim().length >= 2 || "Escribe tu nombre."; },
      email: function (v) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || "Escribe un correo válido, por ejemplo nombre@empresa.com.";
      },
      telefono: function (v) {
        return !v.trim() || /^[+()\d\s.-]{6,20}$/.test(v.trim()) || "Revisa el teléfono: solo números, espacios y el prefijo.";
      },
      mensaje: function (v) { return v.trim().length >= 10 || "Cuéntanos un poco más (mínimo 10 caracteres)."; },
      privacidad: function (_v, el) { return el.checked || "Necesitamos tu consentimiento para poder responderte."; }
    };

    function validate(el) {
      var rule = rules[el.name];
      if (!rule) return true;
      var result = rule(el.value, el);
      var ok = result === true;
      var field = el.closest(".field");
      var error = $("#e-" + el.name);
      if (field) field.classList.toggle("is-invalid", !ok);
      el.setAttribute("aria-invalid", ok ? "false" : "true");
      if (error) error.textContent = ok ? "" : result;
      return ok;
    }

    if (message && counter) {
      message.addEventListener("input", function () { counter.textContent = String(message.value.length); });
    }
    form.addEventListener("focusout", function (e) {
      var el = e.target;
      if (el.name && rules[el.name] && el.type !== "checkbox" && el.value) validate(el);
    });
    form.addEventListener("input", function (e) {
      var el = e.target;
      if (el.closest && el.closest(".is-invalid")) validate(el);
      if (status) status.textContent = "";
    });
    form.addEventListener("change", function (e) {
      if (e.target.name === "privacidad") validate(e.target);
    });

    function buildMessage(data) {
      var services = data.getAll("servicios");
      var lines = [
        "Hola, Lovert Studio:",
        "",
        String(data.get("mensaje") || "").trim(),
        "",
        "— Datos de contacto —",
        "Nombre: " + String(data.get("nombre") || "").trim()
      ];
      var company = String(data.get("empresa") || "").trim();
      var phone = String(data.get("telefono") || "").trim();
      var web = String(data.get("web") || "").trim();
      if (company) lines.push("Empresa: " + company);
      lines.push("Correo: " + String(data.get("email") || "").trim());
      if (phone) lines.push("Teléfono: " + phone);
      if (web) lines.push("Web actual: " + web);
      var plan = $('input[name="modalidad"]:checked', form);
      var price = plan ? priceText(plan) : "";
      lines.push("Modalidad: " + (plan ? plan.value : "Aún no lo sé") + (price ? " (" + price + ")" : ""));
      lines.push("Quiere recibir: " + (data.get("tipo") === "Información" ? "más información" : "un presupuesto"));
      if (services.length) lines.push("Servicios: " + services.join(", "));
      lines.push("Plazo deseado: " + (data.get("plazo") || "Sin fecha definida"));
      return lines.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var firstInvalid = null;
      $$("[name]", form).forEach(function (el) {
        if (rules[el.name] && !validate(el) && !firstInvalid) firstInvalid = el;
      });
      if (firstInvalid) {
        if (status) status.textContent = "Revisa los campos marcados para continuar.";
        firstInvalid.focus();
        return;
      }
      var data = new FormData(form);
      var who = String(data.get("empresa") || "").trim() || String(data.get("nombre") || "").trim();
      var plan = $('input[name="modalidad"]:checked', form);
      var subject = "Solicitud de " + (data.get("tipo") === "Información" ? "información" : "presupuesto") +
        (plan && plan.getAttribute("data-key") ? " · " + plan.value : "") + " · " + who;
      lastBody = buildMessage(data);
      if (summary) summary.textContent = "Para: " + email + "\nAsunto: " + subject + "\n\n" + lastBody;
      if (mailto) mailto.href = "mailto:" + email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lastBody);
      form.hidden = true;
      if (success) {
        success.hidden = false;
        success.focus({ preventScroll: true });
        var top = success.getBoundingClientRect().top + window.scrollY - 120;
        window.scrollTo({ top: top, behavior: reduced ? "auto" : "smooth" });
      }
    });

    function legacyCopy(text) {
      var area = doc.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      doc.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = doc.execCommand("copy"); } catch (_err) { ok = false; }
      doc.body.removeChild(area);
      return ok;
    }
    function copyText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(function () {
          if (!legacyCopy(text)) throw new Error("copy");
        });
      }
      return legacyCopy(text) ? Promise.resolve() : Promise.reject(new Error("copy"));
    }
    function selectSummary() {
      if (!summary || !window.getSelection) return;
      var range = doc.createRange();
      range.selectNodeContents(summary);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }

    var copyBtn = $("[data-copy]");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyText("Para: " + email + "\n\n" + lastBody).then(function () {
          toast("Solicitud copiada. Pégala en un correo para " + email);
        }, function () {
          selectSummary();
          toast("Texto seleccionado: pulsa ⌘C (o Ctrl+C) para copiarlo.");
        });
      });
    }
    var resetBtn = $("[data-reset]");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        form.reset();
        if (counter) counter.textContent = "0";
        $$(".is-invalid", form).forEach(function (f) { f.classList.remove("is-invalid"); });
        $$(".field-error", form).forEach(function (p) { p.textContent = ""; });
        $$("[aria-invalid]", form).forEach(function (el) { el.removeAttribute("aria-invalid"); });
        if (success) success.hidden = true;
        form.hidden = false;
        var first = $("#f-nombre");
        if (first) first.focus();
      });
    }
  }

  /* ---------- Pie: letras que ruedan al pasar el ratón (sin GSAP) ---------- */
  function initRoll() {
    $$("[data-roll]").forEach(function (el) {
      if (el.querySelector(".rch")) return;
      var n = 0;
      (function walk(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child.nodeType === 3) {
            var frag = doc.createDocumentFragment();
            Array.from(child.textContent).forEach(function (c) {
              if (/\s/.test(c)) { frag.appendChild(doc.createTextNode(c)); return; }
              var span = doc.createElement("span");
              span.className = "rch";
              span.style.setProperty("--i", n++);
              span.textContent = c;
              frag.appendChild(span);
            });
            node.replaceChild(frag, child);
          } else if (child.nodeType === 1) { walk(child); }
        });
      })(el);
    });
  }

  // Divide un texto en palabras conservando <em> y demás etiquetas
  function splitWords(el) {
    if (el.__words) return el.__words;
    var words = [];
    // La puntuación pegada a una etiqueta («<em>…</em>,») no debe saltar sola de línea
    $$("*", el).forEach(function (tag) {
      var next = tag.nextSibling;
      if (!next || next.nodeType !== 3 || tag.parentNode.classList.contains("nowrap")) return;
      var m = next.textContent.match(/^[^\s]+/);
      if (!m) return;
      var glue = doc.createElement("span");
      glue.className = "nowrap";
      tag.parentNode.insertBefore(glue, tag);
      glue.appendChild(tag);
      glue.appendChild(doc.createTextNode(m[0]));
      next.textContent = next.textContent.slice(m[0].length);
    });
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = doc.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(part)); return; }
            var outer = doc.createElement("span");
            var inner = doc.createElement("span");
            outer.className = "split-w";
            inner.textContent = part;
            outer.appendChild(inner);
            frag.appendChild(outer);
            words.push(inner);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== "BR" && !child.classList.contains("sr-only")) {
          walk(child);
        }
      });
    })(el);
    el.__words = words;
    return words;
  }

  /* =====================================================================
     La cámara: entrar en el ordenador y salir de él
     Cada capa del escritorio tiene una profundidad (data-z; la pantalla está
     en 1). La cámara avanza hacia la pantalla y cada capa se mueve y crece lo
     que le toca, como en un espacio real: los libros salen antes que la pared.
     Una sola matemática y dos motores: en ordenador la lleva GSAP con el
     scroll; en táctil se escriben los fotogramas clave una vez y el navegador
     los reproduce con animation-timeline, sin JavaScript durante el scroll.
     ===================================================================== */
  function between(p, a, b) { return clamp01((p - a) / (b - a)); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function px(n) { return n.toFixed(2) + "px"; }
  function moveTo(x, y, s) { return "translate3d(" + px(x) + "," + px(y) + ",0) scale(" + s.toFixed(5) + ")"; }

  function Camera(stage, quality) {
    var cam = { w: 0, h: 0, mx: 0, my: 0, S: 1 };
    var screen = $("[data-pantalla]", stage);
    // En móvil y tableta, mesa, portátil y pantalla son UNA pieza con una sola transformación. Safari mueve
    // las animaciones de scroll en otro hilo: dos piezas hermanas pueden ir un instante a destiempo, y
    // entonces la pantalla se sale del marco. Dentro de la pieza nada se mueve por su cuenta.
    var rig = null, parts = [];
    if (touch) {
      rig = doc.createElement("div");
      rig.className = "pieza";
      parts = [$(".capa-mesa", stage), $(".capa-halo", stage), $(".capa-portatil", stage), screen];
      stage.insertBefore(rig, parts[0]);
      parts.forEach(function (el) { rig.appendChild(el); });
    }
    var layers = $$(".capa[data-z]", stage).filter(function (el) { return parts.indexOf(el) < 0; })
      .map(function (el) { return { el: el, d: parseFloat(el.getAttribute("data-z")) }; });
    var ints = $$("[data-int]", screen).map(function (el) { return { el: el, d: parseFloat(el.getAttribute("data-int")) }; });
    var rest = {}, aim = {};

    // Mide las capas en reposo y prepara la pantalla a su tamaño final, para que llegue nítida
    cam.measure = function () {
      layers.forEach(function (l) { l.el.style.transform = "none"; });
      screen.removeAttribute("style");
      if (rig) { rig.removeAttribute("style"); parts.forEach(function (el) { el.removeAttribute("style"); }); }
      var box = stage.getBoundingClientRect();
      cam.w = box.width; cam.h = box.height;
      layers.forEach(function (l) {
        var r = l.el.getBoundingClientRect();
        l.x = r.left - box.left - cam.w / 2; l.y = r.top - box.top - cam.h / 2; l.w = r.width; l.h = r.height;
      });
      var s = screen.getBoundingClientRect();
      rest = { w: s.width, h: s.height, x: s.left - box.left + s.width / 2 - cam.w / 2, y: s.top - box.top + s.height / 2 - cam.h / 2 };
      cam.S = Math.max(cam.w / rest.w, cam.h / rest.h) * 1.012;
      var k = cam.S * quality;
      if (rig) {
        var boxes = parts.map(function (el) { return el.getBoundingClientRect(); });
        rig.style.cssText = "inset:auto;left:50%;top:50%;width:0;height:0";
        parts.forEach(function (el, n) {
          var r = boxes[n], x = (r.left - box.left - cam.w / 2) * k, y = (r.top - box.top - cam.h / 2) * k;
          // La pantalla se maqueta grande para que llegue nítida; las fotos van a su tamaño, con una escala fija que no gasta memoria
          el.style.cssText = "left:0;top:0;right:auto;bottom:auto;transform-origin:0 0;" + (el === screen
            ? "left:" + px(x) + ";top:" + px(y) + ";width:" + px(r.width * k) + ";height:" + px(r.height * k)
            : "width:" + px(r.width) + ";height:" + px(r.height) + ";transform:" + moveTo(x, y, k));
        });
      } else {
        screen.style.cssText = "left:0;top:0;bottom:auto;transform-origin:0 0;width:" + px(rest.w * k) + ";height:" + px(rest.h * k);
      }
      ints.forEach(function (i) {
        i.x = i.el.offsetLeft + i.el.offsetWidth / 2 - rest.w * k / 2;
        i.y = i.el.offsetTop + i.el.offsetHeight / 2 - rest.h * k / 2;
      });
      // Punto al que mira la cámara. En vertical solo cabe una parte de la pantalla: se entra por la primera web
      aim = { x: rest.x, y: rest.y, in: 0 };
      if (ints.length && cam.h > cam.w * 1.1) {
        var first = ints[2], wide = rest.w * k, half = cam.w * quality / 2;
        var edge = first.x - first.el.offsetWidth / 2 - 0.022 * wide;
        aim.in = Math.max(half - wide / 2, Math.min(first.x, edge + half));
        aim.x = rest.x + aim.in / k;
      }
      return cam;
    };

    // Dónde queda el centro de la pantalla y cuánto ha crecido con la cámara en e (0 reposo · 1 dentro)
    cam.screenAt = function (e) {
      var g = Math.pow(cam.S, e), free = 1 - e;
      return { x: aim.x * free - (aim.x - rest.x) * g - cam.mx * free * g, y: rest.y * free - cam.my * free * g, g: g };
    };

    cam.frame = function (e, z, put) {
      var c = 1 - Math.pow(cam.S, -e);
      var a = 1 - (1 - e) * Math.pow(cam.S, -e);
      var ox = a * aim.x + cam.mx * (1 - e), oy = a * rest.y + cam.my * (1 - e);
      // Con la pantalla llena, lo que queda detrás no se pinta
      var full = e >= 1 && z > 0.04;
      layers.forEach(function (l) {
        var k = l.d - c;
        if (k < 0.09 || full) { put(l.el, null, 0); return; }
        var x = (l.x * l.d - ox) / k, y = (l.y * l.d - oy) / k, s = l.d / k;
        // Fuera del encuadre no se pinta
        var out = x > cam.w * 0.5 || x + l.w * s < cam.w * -0.5 || y > cam.h * 0.5 || y + l.h * s < cam.h * -0.5;
        put(l.el, moveTo(x - l.x, y - l.y, s), out ? 0 : l.d < 1 ? between(k, 0.09, 0.22) : 1);
      });
      var at = cam.screenAt(e);
      if (rig) put(rig, moveTo(-ox * at.g, -oy * at.g, at.g / (cam.S * quality)), 1);
      else put(screen, moveTo(at.x + (cam.w - rest.w * at.g) / 2, at.y + (cam.h - rest.h * at.g) / 2, at.g / (cam.S * quality)), 1);
      // Las ventanas solo se separan del cristal cuando z avanza, alrededor del punto al que se mira
      ints.forEach(function (i) {
        var k = i.d - z;
        if (k < 0.2) { put(i.el, null, 0); return; }
        var f = i.d / k;
        put(i.el, moveTo((i.x - aim.in) * (f - 1), i.y * (f - 1), f), between(k, 0.2, 0.42));
      });
    };
    return cam;
  }

  // Motor de ordenador: escribe estilos solo si cambian
  function put(el, transform, opacity) {
    if (transform !== null && el.__t !== transform) { el.style.transform = el.__t = transform; }
    var o = opacity.toFixed(3);
    if (el.__o !== o) {
      el.style.opacity = el.__o = o;
      el.style.visibility = opacity > 0.002 ? "" : "hidden";
    }
  }

  // Motor táctil: recorre la escena una vez y la guarda como @keyframes ligados al scroll
  function bake(wrap, name, cam, frame) {
    var STEPS = 100;
    var tracks = [];
    function add(el, transform, opacity) {
      var t = null;
      for (var i = 0; i < tracks.length; i++) if (tracks[i].el === el) { t = tracks[i]; break; }
      if (!t) { t = { el: el, keys: [] }; tracks.push(t); }
      if (transform === null) transform = t.keys.length ? t.keys[t.keys.length - 1].t : "none";
      t.keys.push({ t: transform, o: opacity.toFixed(3) });
    }
    for (var n = 0; n <= STEPS; n++) frame(n / STEPS, add);
    var css = "";
    tracks.forEach(function (t, i) {
      var id = name + i;
      var fades = t.keys.some(function (k) { return k.o !== t.keys[0].o; });
      css += "@keyframes " + id + "{";
      t.keys.forEach(function (k, n) {
        var a = t.keys[n - 1], b = t.keys[n + 1];
        if (a && b && a.t === k.t && b.t === k.t && a.o === k.o && b.o === k.o) return;
        css += (n / STEPS * 100).toFixed(3) + "%{transform:" + k.t + (fades ? ";opacity:" + k.o : "") + "}";
      });
      css += "}";
      t.el.style.opacity = fades ? "" : t.keys[0].o;
      t.el.style.animation = id + " linear both";
      t.el.style.animationTimeline = "--" + name;
      // Recorrido fijo en píxeles: así no cambia cuando Safari esconde o enseña su barra
      t.el.style.animationRange = "contain 0px contain " + (wrap.offsetHeight - cam.h).toFixed(1) + "px";
    });
    var tag = $("#" + name + "-frames") || doc.createElement("style");
    tag.id = name + "-frames";
    tag.textContent = css;
    doc.head.appendChild(tag);
    wrap.style.viewTimelineName = "--" + name;
    wrap.style.viewTimelineAxis = "block";
  }

  // Une una escena con el scroll, con el motor que toque
  function drive(wrap, name, cam, frame) {
    wrap.classList.add("is-vivo");
    cam.measure();
    var width = window.innerWidth;
    var far = new IntersectionObserver(function (entries) {
      wrap.classList.toggle("is-lejos", !entries[entries.length - 1].isIntersecting);
    }, { rootMargin: "150% 0px" });
    far.observe(wrap);

    if (touch && window.CSS && CSS.supports("animation-timeline: view()")) {
      bake(wrap, name, cam, frame);
      window.addEventListener("resize", function () {
        // La barra de Safari cambia el alto al bajar: solo cuenta un giro de pantalla
        if (window.innerWidth === width) return;
        width = window.innerWidth;
        setTimeout(function () {
          $$("*", wrap).forEach(function (el) { if (el.style.animationTimeline) el.style.animation = el.style.animationTimeline = "none"; });
          cam.measure();
          bake(wrap, name, cam, frame);
        }, 250);
      }, { passive: true });
      return;
    }

    // Avance suavizado propio: sirve igual para el ordenador y para móviles sin animation-timeline
    var now = -1, goal = 0, top = 0, travel = 1, active = false, last = "";
    function place() {
      var r = wrap.getBoundingClientRect();
      top = r.top + window.scrollY;
      travel = Math.max(1, wrap.offsetHeight - cam.h);
    }
    function tick(_time, delta) {
      if (!active) return;
      goal = clamp01((window.scrollY - top) / travel);
      now = now < 0 ? goal : now + (goal - now) * (1 - Math.exp(-Math.min(delta || 16, 60) / (touch ? 40 : 85)));
      if (Math.abs(goal - now) < 0.00012) now = goal;
      var key = now.toFixed(5) + "|" + cam.mx.toFixed(1) + "|" + cam.my.toFixed(1);
      if (key === last) return;
      last = key;
      frame(now, put);
    }
    function refresh() { cam.measure(); place(); last = ""; }
    place();
    active = true; tick(0, 16);
    new IntersectionObserver(function (entries) {
      active = entries[entries.length - 1].isIntersecting;
      if (active) { place(); last = ""; }
    }, { rootMargin: "20% 0px" }).observe(wrap);
    gsap.ticker.add(tick);
    if (touch) {
      window.addEventListener("resize", function () { if (window.innerWidth !== width) { width = window.innerWidth; setTimeout(refresh, 250); } }, { passive: true });
    } else {
      window.addEventListener("resize", function () { refresh(); }, { passive: true });
      ST.addEventListener("refresh", function () { place(); last = ""; });
    }
  }

  // El cursor asoma la cabeza: desplaza la cámara unos píxeles y cada capa responde según su distancia
  function look(area, cam) {
    if (!finePointer || touch) return;
    var x = gsap.quickTo(cam, "mx", { duration: 1.3, ease: "power3" });
    var y = gsap.quickTo(cam, "my", { duration: 1.3, ease: "power3" });
    area.addEventListener("pointermove", function (e) {
      x((e.clientX / window.innerWidth - 0.5) * 26);
      y((e.clientY / window.innerHeight - 0.5) * 14);
    });
    area.addEventListener("pointerleave", function () { x(0); y(0); });
  }

  // Los lados del trayecto llevan la mitad de velocidad constante: arranca sin tirones y no se hace lento
  function approach(t) { return 0.45 * t + 0.55 * smooth(t); }

  /* Portada: escritorio → pantalla → interior de la web → manifiesto */
  function motionPortal() {
    var wrap = $("[data-portal]");
    var stage = $("[data-portal-stage]");
    if (!wrap || !stage || reduced) return;
    var cam = Camera($("[data-escena]", stage), touch ? 0.6 : 1);
    var veil = $("[data-velo]", stage);
    var shine = $("[data-brillo]", stage);
    var pixels = $("[data-pixeles]", stage);
    var copy = $("[data-portal-copy]", stage);
    var hint = $("[data-hero-scroll]", stage);
    var inside = $("[data-dentro]", stage);
    var text = $("[data-manifiesto]", stage);
    var cota = $("[data-cota]", stage);
    var words = touch ? $$(".frase", text) : splitWords(text);
    var tunnel = $$(touch ? "[data-tunel] .vent" : "[data-tunel] [data-t]", stage).map(function (el) {
      return { el: el, d: +el.getAttribute("data-t"), x: +el.getAttribute("data-x"), y: +el.getAttribute("data-y") };
    });
    if (touch) words.forEach(function (w) { w.style.display = "inline-block"; });

    function frame(p, put) {
      var tall = cam.h > cam.w * 1.1;
      var e = approach(between(p, 0, 0.42));
      // En móvil y tableta no se avanza por dentro hasta que la pantalla ocupa todo el encuadre
      var t = between(p, tall || touch ? 0.43 : 0.37, 0.72);
      var z = 3.05 * (0.5 * t + 0.5 * t * t);
      cam.frame(e, z, put);
      put(veil, "none", e >= 1 && z > 0.04 ? 0 : 0.62 * smooth(e));
      put(shine, "none", 1 - e);
      // El instante de cruzar el cristal: los subpíxeles crecen y desaparecen
      put(pixels, "scale(" + (1 + 2.2 * between(p, 0.34, 0.5)).toFixed(4) + ")", (tall || touch ? 0.24 : 0.5) * smooth(between(p, 0.33, 0.4)) * (1 - smooth(between(p, 0.4, 0.49))));
      tunnel.forEach(function (w) {
        var k = w.d - z;
        if (k < 0.22) { put(w.el, null, 0); return; }
        put(w.el, moveTo(w.x * cam.w / k, w.y * cam.h / k, 1 / k), between(z, 0.72, 1.05) * between(2 - k, 0, 0.8) * between(k, 0.22, 0.42));
      });
      var gone = between(p, 0.015, 0.17);
      put(copy, moveTo(-gone * cam.w * 0.09, -gone * cam.h * 0.05, 1 + gone * 0.22), 1 - smooth(gone));
      put(hint, "none", 1 - between(p, 0.005, 0.05));
      put(inside, "none", between(p, 0.6, 0.64));
      put(text, "scale(" + (0.84 + 0.16 * smooth(between(p, 0.59, 0.9))).toFixed(4) + ")", 1);
      words.forEach(function (w, n) {
        var at = 0.625 + 0.24 * n / words.length;
        put(w, "none", 0.13 + 0.87 * between(p, at, at + (touch ? 0.06 : 0.035)));
      });
      put(cota, "none", between(p, 0.9, 0.95));
    }
    look(stage, cam);
    drive(wrap, "portal", cam, frame);
    // Las webs del recorrido se descodifican con la página en calma, no en mitad del scroll
    window.addEventListener("load", function () {
      $$(".vent img", stage).reduce(function (queue, img) {
        return queue.then(function () { return img.decode ? img.decode().catch(function () {}) : null; });
      }, Promise.resolve());
    });

    // Los botones de la portada no se pueden pulsar cuando ya no se ven, pero sí alcanzar con el teclado
    var mark = doc.createElement("i");
    mark.setAttribute("aria-hidden", "true");
    mark.style.cssText = "position:absolute;left:0;top:0;width:1px;height:74vh;pointer-events:none";
    wrap.appendChild(mark);
    new IntersectionObserver(function (entries) {
      wrap.classList.toggle("is-dentro", !entries[entries.length - 1].isIntersecting);
    }).observe(mark);
    copy.addEventListener("focusin", function () { if (wrap.classList.contains("is-dentro")) window.scrollTo({ top: 0, behavior: "auto" }); });
  }

  /* Estudio: el camino inverso. Del interior de la pantalla a la mesa, y un día entero de luz */
  function motionSalida() {
    var wrap = $("[data-salida]");
    var stage = $("[data-salida-stage]");
    if (!wrap || !stage || reduced) return;
    var cam = Camera($("[data-escena]", stage), touch ? 0.6 : 1);
    var title = $("[data-rotulo]", stage);
    if (touch) {
      // El rótulo vive dentro de la pantalla: se mueve con ella y su marco lo recorta
      $("[data-pantalla]", stage).appendChild(title);
      $("[data-escena]", stage).removeAttribute("aria-hidden");
    }
    var scenes = $$("[data-cuadro]", stage);
    var light = {};
    $$("[data-luz]", stage).forEach(function (el) { light[el.getAttribute("data-luz")] = el; });
    var slots = [[0.31, 0.49], [0.51, 0.65], [0.67, 0.81], [0.83, 1.2]];

    function frame(p, put) {
      var portrait = cam.h > cam.w;
      // Después de salir, la cámara respira un poco hacia delante
      var e = p < 0.34 ? 1 - approach(between(p, 0.02, 0.34)) : 0.07 * between(p, 0.34, 1);
      cam.frame(e, 0, put);
      var at = cam.screenAt(e), grow = 1 + (1 - e) * (portrait ? (cam.w > 700 ? 0.95 : 1.35) : 0.12);
      put(title, touch ? "scale(" + (0.6 * grow).toFixed(5) + ")" : moveTo(at.x, at.y, at.g / cam.S * grow), 1);
      scenes.forEach(function (s, n) {
        var a = slots[n][0], b = slots[n][1];
        var on = smooth(between(p, a, a + 0.045)), off = smooth(between(p, b - 0.03, b));
        put(s, "translate3d(0," + ((1 - on) * 46 - off * 46).toFixed(1) + "px,0)", on * (1 - off));
      });
      put(light.manana, "none", between(p, 0.47, 0.54) * (1 - between(p, 0.62, 0.7)));
      put(light.tarde, "none", between(p, 0.62, 0.7) * (1 - between(p, 0.78, 0.86)));
      put(light.noche, "none", between(p, 0.78, 0.87));
    }
    look(stage, cam);
    drive(wrap, "salida", cam, frame);
  }

  /* ---------- Servicios: una web que se construye mientras lees ---------- */
  function initTaller() {
    var stage = $("[data-taller]");
    var marks = $$("[data-fase-marca]");
    if (!stage || !marks.length || !("IntersectionObserver" in window)) return;
    var reached = marks.map(function () { return false; });
    stage.setAttribute("data-fase", "0");
    var narrow = window.matchMedia("(max-width: 960px)").matches;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { reached[marks.indexOf(e.target)] = e.isIntersecting || e.boundingClientRect.top < 0; });
      var last = Math.max(0, reached.lastIndexOf(true));
      var phase = marks[last].getAttribute("data-fase-marca");
      if (stage.getAttribute("data-fase") !== phase) stage.setAttribute("data-fase", phase);
    }, { rootMargin: narrow ? "0px 0px -20% 0px" : "0px 0px -46% 0px" });
    marks.forEach(function (m) { io.observe(m); });
  }

  /* ---------- Pruébalo con tu negocio: la web de ejemplo pasa a ser la del visitante ----------
     El nombre no sale del navegador: solo cambia textos de esta página y adelanta el formulario. */
  function initPrueba() {
    var form = $("[data-prueba]"), stage = $("[data-taller]");
    if (!form || !stage) return;
    var input = $("[data-prueba-nombre]", form), company = $("#f-empresa"), filled = "";
    function build() { if (+stage.getAttribute("data-fase") < 2) stage.setAttribute("data-fase", "2"); }
    input.addEventListener("input", function () {
      var name = input.value.replace(/\s+/g, " ").trim();
      var slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      $$("[data-mi-negocio]").forEach(function (el) { el.textContent = name || "Tu negocio"; });
      $$("[data-mi-url]").forEach(function (el) { el.textContent = slug || "tu-negocio"; });
      $$("[data-mi-saludo]").forEach(function (el) { el.textContent = name ? ", " + name : ""; });
      if (company && company.value === filled) { company.value = name; filled = name; }
      build();
    });
    form.addEventListener("change", function (e) {
      if (e.target.name === "tono") { stage.style.setProperty("--tono", e.target.value); build(); }
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); input.blur(); });
  }

  /* ---------- Proyectos: el índice de la izquierda sigue al portátil que miras ---------- */
  function initProjectIndex() {
    var box = $("[data-projects-now]");
    var cards = $$("[data-project]");
    if (!box || !cards.length || !("IntersectionObserver" in window)) return;
    var n = $("[data-now-n]", box), t = $("[data-now-t]", box);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = cards.indexOf(e.target);
        if (n) n.textContent = pad(i + 1);
        if (t) t.textContent = cards[i].getAttribute("data-title") || "";
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    cards.forEach(function (c) { io.observe(c); });
  }

  /* ---------- Lo que se mece se detiene fuera de la vista ---------- */
  function initPausa() {
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("fuera", !e.isIntersecting); });
    }, { rootMargin: touch ? "40% 0px" : "10% 0px" });
    $$(".pie-luz, .escena, .taller-escena").forEach(function (el) { io.observe(el); });
  }

  /* ---------- Preguntas: el titular engorda bajo el cursor (tipografía variable) ---------- */
  function initPeso() {
    var h = $("#faq-title");
    if (!h || !finePointer || reduced) return;
    var letters = [];
    h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim());
    splitWords(h).forEach(function (w) {
      var chars = Array.from(w.textContent);
      w.textContent = "";
      chars.forEach(function (c) {
        var s = doc.createElement("span");
        s.className = "lt"; s.textContent = c; s.setAttribute("aria-hidden", "true");
        w.appendChild(s); letters.push(s);
      });
    });
    var area = h.closest(".faq-head") || h, wait = false;
    area.addEventListener("pointermove", function (e) {
      if (wait) return;
      wait = true;
      window.requestAnimationFrame(function () {
        wait = false;
        var boxes = letters.map(function (l) { return l.getBoundingClientRect(); });
        letters.forEach(function (l, i) {
          var r = boxes[i];
          var far = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
          l.style.fontWeight = String(Math.round((400 + 400 * clamp01(1 - far / 190)) / 20) * 20);
        });
      });
    });
    area.addEventListener("pointerleave", function () { letters.forEach(function (l) { l.style.fontWeight = ""; }); });
  }

  /* =====================================================================
     Movimiento con GSAP + ScrollTrigger (lib/). Si no cargan, la web
     sigue completa con las apariciones CSS. Con «reducir movimiento»
     se desactivan fijados, paralajes y desplazamiento horizontal.
     ===================================================================== */

  function motionProgress() {
    var bar = $("[data-scroll-progress]");
    if (!bar) return;
    gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
  }

  // Titulares: las palabras suben desde una máscara
  function motionSplit() {
    if (reduced) return;
    var heads = $$("[data-split]");
    heads.forEach(function (el) {
      var words = splitWords(el);
      if (!words.length) return;
      gsap.from(words, {
        yPercent: 120, rotate: 3, duration: 1.15, ease: "expo.out", stagger: 0.06,
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
        onComplete: function () { el.classList.add("is-split-done"); }
      });
    });
    // Red de seguridad: nada se queda oculto si algo falla
    setTimeout(function () {
      heads.forEach(function (el) {
        if (el.classList.contains("is-split-done") || !el.__words) return;
        if (el.getBoundingClientRect().top < window.innerHeight) {
          gsap.to(el.__words, { yPercent: 0, rotate: 0, duration: 0.6, overwrite: true });
          el.classList.add("is-split-done");
        }
      });
    }, 6000);
  }

  // Cinta: acelera, cambia de sentido y se inclina con la velocidad del scroll
  function motionMarquee() {
    var wrap = $("[data-marquee]");
    var track = wrap ? $(".marquee-track", wrap) : null;
    if (!track || reduced) return;
    var group = track.firstElementChild;
    var width = group ? group.offsetWidth : 0;
    var x = 0, vel = 0, dir = 1, hover = false, active = false;
    track.style.animation = "none";
    var skew = gsap.quickTo(track, "skewX", { duration: 0.5, ease: "power3" });
    window.addEventListener("resize", function () { width = group.offsetWidth; }, { passive: true });
    wrap.addEventListener("pointerenter", function () { hover = true; });
    wrap.addEventListener("pointerleave", function () { hover = false; });
    ST.create({
      trigger: wrap, start: "top bottom", end: "bottom top",
      onToggle: function (self) { active = self.isActive; },
      onUpdate: function (self) { vel = self.getVelocity(); if (self.direction) dir = self.direction; }
    });
    gsap.ticker.add(function (_time, delta) {
      if (!active || !width) return;
      var dt = Math.min(delta, 50) / 16.67;
      x -= ((hover ? 0.3 : 1) + Math.min(Math.abs(vel) / 240, 12)) * dt * dir;
      if (x <= -width) x += width;
      if (x > 0) x -= width;
      gsap.set(track, { x: x });
      vel *= 0.9;
      skew(Math.max(-9, Math.min(9, vel / -280)));
    });
  }

  // Proceso: un tablero que se recorre en horizontal. El cursor lleva el cable de un lienzo al siguiente
  function motionProcess(mm) {
    var section = $("[data-process]");
    var track = $("[data-process-track]");
    if (!section || !track) return;
    var steps = $$("[data-process-step]", section);
    var boards = steps.map(function (s) { return $("[data-lienzo]", s); });
    var jumps = $$("[data-ir]", section);
    var fill = $("[data-process-fill]");
    var counter = $("[data-process-current]");
    var guide = $("[data-guia]", section), verb = $("[data-guia-t]", section);
    var LAST = steps.length - 1;
    mm.add("(min-width: 961px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)", function () {
      section.classList.add("is-horizontal");
      steps.forEach(function (s) { s.classList.remove("is-active", "is-past"); });
      var spots = [], seen = false, active = -2, drawn = steps.map(function () { return -1; });
      function distance() { return Math.max(0, track.scrollWidth - window.innerWidth); }
      // Se mide solo al recalcular: durante el scroll no se lee el diseño
      function measure() {
        spots = steps.map(function (s, n) {
          var w = boards[n].offsetWidth, h = boards[n].offsetHeight;
          return { l: s.offsetLeft, r: s.offsetLeft + w, x: s.offsetLeft + w * 0.74, y: boards[n].offsetTop + h * 0.84 };
        });
      }
      function render(p) {
        if (!spots.length) return;
        var t = p * LAST, n = Math.min(LAST - 1, Math.floor(t));
        var f = smooth(between(t - n, 0.16, 0.78));
        var a = spots[n], b = spots[n + 1], x = a.x + (b.x - a.x) * f;
        var wire = clamp01((x - a.r) / Math.max(1, b.l - a.r));
        guide.style.transform = "translate3d(" + px(x) + "," + px(a.y + (b.y - a.y) * smooth(wire)) + ",0)";
        steps.forEach(function (s, i) {
          var d = i < n ? 1 : i > n ? 0 : wire;
          if (drawn[i] !== d) { drawn[i] = d; s.style.setProperty("--draw", d.toFixed(3)); }
        });
        if (fill) fill.style.transform = "scaleX(" + p.toFixed(4) + ")";
        var now = !seen ? -1 : wire > 0.98 ? n + 1 : n;
        if (now === active) return;
        active = now;
        steps.forEach(function (s, i) {
          s.classList.toggle("is-active", i === now);
          s.classList.toggle("is-past", i < now);
        });
        jumps.forEach(function (b, i) {
          b.classList.toggle("is-hecha", i < now);
          if (i === Math.max(now, 0)) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
        });
        if (counter) counter.textContent = pad(Math.max(now, 0) + 1);
        if (verb) verb.textContent = jumps[Math.max(now, 0)].getAttribute("data-verbo");
      }
      measure();
      var tween = gsap.to(track, {
        x: function () { return -distance(); },
        ease: "none",
        onUpdate: function () { render(this.progress()); },
        scrollTrigger: {
          trigger: section, start: "top top", end: function () { return "+=" + distance() * 1.25; },
          pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 1,
          onRefresh: function () { measure(); active = -2; render(tween ? tween.progress() : 0); }
        }
      });
      render(0);
      ST.create({ trigger: section, start: "top 45%", once: true, onEnter: function () { seen = true; render(tween.progress()); } });
      function jump(e) {
        var st = tween.scrollTrigger;
        window.scrollTo({ top: st.start + (st.end - st.start) * (+e.currentTarget.getAttribute("data-ir") / LAST), behavior: "smooth" });
      }
      jumps.forEach(function (b) { b.addEventListener("click", jump); });
      // El lienzo se inclina hacia el cursor
      function tilt(e) {
        var box = e.currentTarget, r = box.getBoundingClientRect();
        box.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 9 + "deg");
        box.style.setProperty("--rx", (0.5 - (e.clientY - r.top) / r.height) * 9 + "deg");
      }
      function flat(e) { e.currentTarget.style.setProperty("--ry", "0deg"); e.currentTarget.style.setProperty("--rx", "0deg"); }
      if (finePointer) boards.forEach(function (b) { b.addEventListener("pointermove", tilt); b.addEventListener("pointerleave", flat); });
      // Se anima el contenido, no el paso: los pasos son disparadores y ScrollTrigger los reinicia al recalcular
      gsap.from(track.querySelectorAll(".lienzo, .process-body, .process-num, .process-cta"), {
        y: 70, opacity: 0, duration: 1.1, ease: "expo.out", stagger: 0.05,
        scrollTrigger: { trigger: section, start: "top 65%", once: true }
      });
      // Con teclado: si el foco entra en un panel fuera de la vista, lo trae a la vista
      function onFocus(e) {
        var st = tween.scrollTrigger;
        var panel = e.target.closest(".process-step, .process-cta");
        if (!st || !panel) return;
        var left = panel.getBoundingClientRect().left - track.getBoundingClientRect().left;
        var ratio = clamp01((left - window.innerWidth * 0.3) / Math.max(distance(), 1));
        var target = st.start + (st.end - st.start) * ratio;
        // El navegador también desplaza al enfocar: se hace instantáneo y se corrige justo después
        root.style.scrollBehavior = "auto";
        setTimeout(function () {
          window.scrollTo(0, target);
          gsap.set(track, { x: -distance() * ratio });
          root.style.scrollBehavior = "";
        }, 30);
      }
      track.addEventListener("focusin", onFocus);
      return function () {
        section.classList.remove("is-horizontal");
        track.removeEventListener("focusin", onFocus);
        jumps.forEach(function (b) { b.removeEventListener("click", jump); });
        boards.forEach(function (b) { b.removeEventListener("pointermove", tilt); b.removeEventListener("pointerleave", flat); });
      };
    });
  }

  // Proyectos: cada portátil se abre con el scroll, con la bisagra en la base
  function motionProjects(mm) {
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      $$(".project-grid .project").forEach(function (item) {
        var lid = $("[data-tapa]", item), shade = $("[data-sombra]", item);
        var tl = gsap.timeline({ scrollTrigger: { trigger: item, start: "top 96%", end: "top 26%", scrub: 0.5 } });
        tl.fromTo(lid, { rotationX: -84 }, { rotationX: 0, ease: "power1.out", duration: 1 }, 0)
          .fromTo(shade, { opacity: 1 }, { opacity: 0, ease: "none", duration: 0.8 }, 0.12);
      });
    });
  }

  // Cifras: cada dígito rueda por separado; el lector de pantalla lee el número entero
  function splitAmounts(section) {
    $$("[data-amount]", section).forEach(function (el) {
      var value = el.textContent.trim();
      el.textContent = "";
      Array.from(value).forEach(function (c) {
        var d = doc.createElement("span");
        d.textContent = c;
        d.setAttribute("aria-hidden", "true");
        el.appendChild(d);
      });
      var sr = doc.createElement("i");
      sr.className = "sr-only";
      sr.textContent = value;
      el.parentNode.insertBefore(sr, el);
    });
  }

  // Tarifas: el boceto se dibuja al bajar y la web elegida se monta bloque a bloque
  function motionPlans(mm) {
    var section = $("[data-plans]");
    var stage = $("[data-plans-stage]");
    if (!section || !stage) return;
    var figs = $$("[data-fz]", stage);
    var panels = $("[data-plans-panels]");

    splitAmounts(section);

    function play(panel, dir) {
      if (!panel) return;
      var digits = $$("[data-amount] span", panel);
      var name = $(".plan-name", panel);
      var rest = $$(".plan-ref, .plan-for, .plan-price-note, .plan-features li", panel);
      gsap.killTweensOf(digits.concat(rest, name));
      gsap.fromTo(digits, { yPercent: 105 * dir }, { yPercent: 0, duration: 0.95, ease: "expo.out", stagger: 0.06 });
      gsap.fromTo(name, { x: 44 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: 0.8, ease: "expo.out", clearProps: "transform,opacity" });
      gsap.fromTo(rest, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out", stagger: 0.03, delay: 0.1, clearProps: "transform,opacity" });
    }

    planChange = function (panel, dir) {
      if (!reduced) play(panel, dir);
      // En móvil la ficha cambia de alto: recalcula las posiciones de lo que viene debajo
      if (window.innerWidth <= 700) setTimeout(function () { ST.refresh(); }, 60);
    };

    mm.add("(prefers-reduced-motion: reduce)", function () { stage.classList.add("is-built"); });
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      var tl = gsap.timeline({ scrollTrigger: { trigger: stage, start: "top 84%", end: "top 26%", scrub: 0.5 } });
      tl.fromTo("[data-plans-ground]", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "none" }, 0);
      figs.forEach(function (fig, n) {
        var at = 0.1 + n * 0.1;
        tl.fromTo($$(".p-out", fig), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.55, ease: "none" }, at)
          .fromTo($(".fz-plano", fig), { clipPath: "inset(-4% -10% 104% -10%)" }, { clipPath: "inset(-4% -10% -4% -10%)", duration: 0.55, ease: "none" }, at);
      });
      ST.create({ trigger: stage, start: "top 42%", once: true, onEnter: function () { stage.classList.add("is-built"); } });
      ST.create({ trigger: panels, start: "top 82%", once: true, onEnter: function () { play($(".plan-panel.is-active", panels), 1); } });
      // Si se llega por un enlace o con el teclado, la web elegida tampoco puede quedarse sin montar
      stage.addEventListener("focusin", function () { stage.classList.add("is-built"); });
    });
  }

  // Presupuesto: la propuesta se escribe sola al bajar y se inclina con el cursor
  function motionBudget(mm) {
    var wrap = $("[data-sheet-wrap]");
    var sheet = $("[data-sheet]");
    if (!wrap || !sheet) return;
    var lines = $$("[data-sheet-line]", sheet);
    var checks = lines.map(function (l) { return $(".icon", l); });
    var total = $("[data-sheet-total]", sheet);
    var sign = $("[data-sheet-sign] path", sheet);
    var stamp = $("[data-sheet-stamp]", sheet);
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      var len = sign ? Math.ceil(sign.getTotalLength()) : 0;
      gsap.set(sheet, { rotation: -2.5 });
      if (sign) gsap.set(sign, { strokeDasharray: len, strokeDashoffset: len });
      var tl = gsap.timeline({ scrollTrigger: { trigger: wrap, start: "top 80%", end: "bottom 60%", scrub: 0.6 } });
      tl.from(sheet, { y: 90, rotation: 5, duration: 1, ease: "power2.out" }, 0)
        .from(lines, { opacity: 0, x: -18, duration: 0.5, stagger: 0.3, ease: "power2.out" }, 0.3)
        .from(checks, { strokeDashoffset: 16, duration: 0.4, stagger: 0.3, ease: "none" }, 0.45);
      if (total) tl.from(total, { opacity: 0, y: 14, duration: 0.5 }, ">-0.1");
      if (sign) tl.to(sign, { strokeDashoffset: 0, duration: 1.1, ease: "none" }, ">");
      if (stamp) tl.from(stamp, { opacity: 0, scale: 2.2, rotation: -26, duration: 0.45, ease: "back.out(2)" }, ">-0.25");

      if (!finePointer) return;
      var rx = gsap.quickTo(sheet, "rotationX", { duration: 0.8, ease: "power3" });
      var ry = gsap.quickTo(sheet, "rotationY", { duration: 0.8, ease: "power3" });
      function move(e) {
        var r = wrap.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 14);
        rx(((e.clientY - r.top) / r.height - 0.5) * -10);
      }
      function leave() { rx(0); ry(0); }
      wrap.addEventListener("pointermove", move);
      wrap.addEventListener("pointerleave", leave);
      return function () {
        wrap.removeEventListener("pointermove", move);
        wrap.removeEventListener("pointerleave", leave);
      };
    });
  }

  // Estudio: la franja tipográfica cruza la pantalla
  function motionStudio(mm) {
    var strip = $("[data-strip]");
    if (!strip) return;
    mm.add("(prefers-reduced-motion: no-preference)", function () {
      gsap.fromTo(strip, { xPercent: 0 }, { xPercent: -16, ease: "none", scrollTrigger: { trigger: strip, start: "top bottom", end: "bottom top", scrub: true } });
    });
  }

  // Contacto: una lámpara que acompaña al cursor
  function motionLamp() {
    var area = $("[data-contacto]");
    var lamp = $("[data-contact-luz]");
    if (!area || !lamp || !finePointer || reduced) return;
    var x = gsap.quickTo(lamp, "x", { duration: 1.4, ease: "power3" });
    var y = gsap.quickTo(lamp, "y", { duration: 1.4, ease: "power3" });
    area.addEventListener("pointermove", function (e) {
      var r = area.getBoundingClientRect();
      x(e.clientX - r.left); y(e.clientY - r.top);
    });
  }

  // Botones magnéticos
  function motionMagnetic() {
    if (!finePointer || reduced) return;
    $$("[data-magnetic]").forEach(function (el) {
      var xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3" });
      var yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
      });
      el.addEventListener("pointerleave", function () { xTo(0); yTo(0); });
    });
  }

  // Preguntas: apertura y cierre con altura animada
  function motionFaq() {
    if (reduced) return;
    $$("[data-faq] details").forEach(function (item) {
      var summary = $("summary", item);
      var answer = $(".faq-answer", item);
      if (!summary || !answer) return;
      summary.addEventListener("click", function (e) {
        if (!item.open) return;
        e.preventDefault();
        answer.style.overflow = "hidden";
        gsap.to(answer, {
          height: 0, opacity: 0, duration: 0.35, ease: "power2.inOut", overwrite: true,
          onComplete: function () { item.open = false; gsap.set(answer, { clearProps: "height,opacity,overflow" }); }
        });
      });
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        gsap.fromTo(answer, { height: 0, overflow: "hidden" }, { height: "auto", duration: 0.5, ease: "power3.out", overwrite: true, clearProps: "height,overflow" });
      });
    });
  }

  /* =====================================================================
     Movimiento en pantallas táctiles (móvil y tableta)
     Regla: nada de JavaScript por fotograma durante el scroll. Un
     IntersectionObserver avisa una vez y el navegador anima transform y
     opacity por su cuenta (Web Animations). Lo que acompaña al scroll
     (portada, franja, paralaje) está en CSS con animation-timeline.
     ScrollTrigger se apaga: al recalcular lleva el scroll a 0 y lo
     devuelve, y eso en Safari corta la inercia.
     ===================================================================== */
  function motionTouch() {
    var OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
    var canPlay = !reduced && "IntersectionObserver" in window && typeof root.animate === "function";

    function list(x) { return (Array.isArray(x) ? x : [x]).filter(Boolean); }
    function hide(x) { list(x).forEach(function (el) { el.style.opacity = "0"; }); }
    function play(x, frames, o) {
      list(x).forEach(function (el, n) {
        el.style.opacity = "";
        el.animate(frames, { duration: o.t || 900, delay: (o.d || 0) + n * (o.s || 0), easing: o.e || OUT, fill: "backwards" });
      });
    }
    function enter(el, cb, margin) {
      if (!el) return;
      var io = new IntersectionObserver(function (entries) {
        if (!entries.some(function (e) { return e.isIntersecting; })) return;
        io.disconnect();
        cb();
      }, { rootMargin: margin || "0px 0px -14% 0px" });
      io.observe(el);
    }

    /* Tarifas: también funciona con «reducir movimiento», pero sin animar */
    var section = $("[data-plans]");
    var stage = $("[data-plans-stage]");
    function playPlan(panel, dir) {
      if (!panel || !canPlay) return;
      play($$("[data-amount] span", panel), [{ transform: "translateY(" + 105 * dir + "%)" }, { transform: "none" }], { t: 950, s: 60 });
      play($(".plan-name", panel), [{ opacity: 0, transform: "translateX(" + 36 * dir + "px)" }, { opacity: 1, transform: "none" }], { t: 800 });
      play($$(".plan-ref, .plan-for, .plan-price-note, .plan-features li", panel), [{ opacity: 0 }, { opacity: 1 }], { t: 500, s: 30, d: 100, e: "ease-out" });
    }
    if (section && stage) {
      splitAmounts(section);
      planChange = function (panel, dir) { stage.classList.add("is-built"); playPlan(panel, dir); };
    }

    if (!canPlay) { if (stage) stage.classList.add("is-built"); return; }

    /* Titulares: las palabras suben y aparecen */
    $$("[data-split]").forEach(function (el) {
      var words = splitWords(el);
      if (!words.length) return;
      hide(words);
      enter(el, function () {
        play(words, [{ opacity: 0, transform: "translateY(70%) rotate(3deg)" }, { opacity: 1, transform: "none" }], { t: 1000, s: 50 });
        el.classList.add("is-split-done");
      }, "0px 0px -10% 0px");
    });

    /* Tarifas: las webs se despliegan desde la balda y se monta la web elegida */
    if (section && stage) {
      var figs = $$("[data-fz]", stage);
      var ground = $("[data-plans-ground]", stage);
      hide(figs);
      enter(stage, function () {
        play(ground, [{ transform: "scaleX(0)" }, { transform: "none" }], { t: 1100 });
        figs.forEach(function (fig, n) { fig.style.opacity = ""; fig.animate([{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], { duration: 1000, delay: 120 + n * 90, easing: OUT, fill: "backwards" }); });
        setTimeout(function () { stage.classList.add("is-built"); }, 620);
      }, "0px 0px -30% 0px");
      enter($("[data-plans-panels]"), function () { playPlan($(".plan-panel.is-active", section), 1); });
      stage.addEventListener("focusin", function () { stage.classList.add("is-built"); });
    }

    /* A medida: la propuesta cae sobre la mesa y se escribe */
    var sheet = $("[data-sheet]");
    if (sheet) {
      var lines = $$("[data-sheet-line]", sheet);
      var total = $("[data-sheet-total]", sheet);
      var sign = $("[data-sheet-sign] path", sheet);
      var stamp = $("[data-sheet-stamp]", sheet);
      var len = sign ? Math.ceil(sign.getTotalLength()) : 0;
      hide([sheet].concat(lines, total, stamp, sign));
      enter($("[data-sheet-wrap]"), function () {
        play(sheet, [{ opacity: 0, transform: "translateY(80px) rotate(5deg)" }, { opacity: 1, transform: "rotate(-2.5deg)" }], { t: 1100 });
        play(lines, [{ opacity: 0, transform: "translateX(-18px)" }, { opacity: 1, transform: "none" }], { t: 600, s: 150, d: 350 });
        var after = 350 + lines.length * 150;
        play(total, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { t: 600, d: after });
        if (sign) { sign.style.strokeDasharray = len; play(sign, [{ opacity: 1, strokeDashoffset: len }, { opacity: 1, strokeDashoffset: 0 }], { t: 1000, d: after + 200, e: "ease-in-out" }); }
        play(stamp, [{ opacity: 0, transform: "rotate(-26deg) scale(2.2)" }, { opacity: 1, transform: "rotate(-8deg)" }], { t: 520, d: after + 900, e: "cubic-bezier(0.34, 1.5, 0.64, 1)" });
      }, "0px 0px -25% 0px");
    }

    /* La cinta se para cuando no se ve */
    var marquee = $("[data-marquee]");
    if (marquee) new IntersectionObserver(function (entries) {
      marquee.classList.toggle("is-off", !entries[entries.length - 1].isIntersecting);
    }).observe(marquee);
  }

  function initMotion() {
    if (!hasGsap) return;
    if (touch) {
      ST.disable();
      root.classList.add("has-gsap");
      safe(motionPortal, "motionPortal");
      safe(motionSalida, "motionSalida");
      safe(motionTouch, "motionTouch");
      safe(motionFaq, "motionFaq");
      return;
    }
    gsap.registerPlugin(ST);
    root.classList.add("has-gsap");
    var mm = gsap.matchMedia();
    safe(motionProgress, "motionProgress");
    safe(motionPortal, "motionPortal");
    safe(motionSalida, "motionSalida");
    safe(motionSplit, "motionSplit");
    safe(motionMarquee, "motionMarquee");
    safe(function () { motionProcess(mm); }, "motionProcess");
    safe(function () { motionProjects(mm); }, "motionProjects");
    safe(function () { motionPlans(mm); }, "motionPlans");
    safe(function () { motionBudget(mm); }, "motionBudget");
    safe(function () { motionStudio(mm); }, "motionStudio");
    safe(motionLamp, "motionLamp");
    safe(motionMagnetic, "motionMagnetic");
    safe(motionFaq, "motionFaq");
    // Recalcula posiciones cuando terminan de cargar fuentes e imágenes
    window.addEventListener("load", function () { ST.refresh(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { ST.refresh(); });
  }

  function boot() {
    safe(initEmail, "initEmail");
    safe(initYear, "initYear");
    safe(initHeader, "initHeader");
    safe(initMenu, "initMenu");
    safe(initScrollSpy, "initScrollSpy");
    safe(initReveal, "initReveal");
    safe(initCota, "initCota");
    safe(initTaller, "initTaller");
    safe(initPrueba, "initPrueba");
    safe(initProjectIndex, "initProjectIndex");
    safe(initPausa, "initPausa");
    safe(initPeso, "initPeso");
    safe(initProcessVertical, "initProcessVertical");
    safe(initProjects, "initProjects");
    safe(initViewCursor, "initViewCursor");
    safe(initPrefill, "initPrefill");
    safe(initPlans, "initPlans");
    safe(initPlanForm, "initPlanForm");
    safe(initFaq, "initFaq");
    safe(initForm, "initForm");
    safe(initRoll, "initRoll");
    safe(initMotion, "initMotion");
    root.classList.add("is-ready");
    // Las escenas fijas alargan la página: si se llega con un enlace a una sección, hay que volver a ella
    var target = location.hash.length > 1 && doc.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) window.addEventListener("load", function () { setTimeout(function () { target.scrollIntoView({ behavior: "auto", block: "start" }); }, 60); });
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
