(function () {
  "use strict";

  const FALLBACK = window.TOP7_DATA;

  const CATEGORY_THEME = {
    "Juegos Estratégicos": "cat-theme-estrategia",
    "Juegos Familiares": "cat-theme-familiar",
    "Juegos de Cartas": "cat-theme-cartas",
    "Cartas Coleccionables": "cat-theme-tcg",
    "Juegos de Rol": "cat-theme-rol",
    "Rompecabezas": "cat-theme-puzzle",
    "Accesorios": "cat-theme-accesorios"
  };

  const CATEGORY_ICON = {
    "Juegos Estratégicos": "psychology",
    "Juegos Familiares": "casino",
    "Juegos de Cartas": "layers",
    "Cartas Coleccionables": "style",
    "Juegos de Rol": "explore",
    "Rompecabezas": "extension",
    "Accesorios": "inventory_2"
  };

  const state = {
    apiOnline: false,
    branchId: 1,
    category: "Todas",
    players: "all",
    sort: "featured",
    search: "",
    criticalOnly: false,
    eventCategory: "Todas",
    reviewType: "Todas",
    mongoSearch: "",
    mongoFourPlus: false,
    cart: [], // [{ productId, qty }]
    enrolledMap: loadStoredObj("top7_enrolled_map"), // { [eventoId]: true }
    sucursales: FALLBACK.SUCURSALES.map((b) => ({ ...b })),
    metodosPago: FALLBACK.METODOS_PAGO.map((m, idx) => ({ id: idx + 1, nombre: m })),
    productos: FALLBACK.PRODUCTOS.map((p) => ({
      ...p,
      stockPorSucursal: { ...p.stockPorSucursal }
    })),
    eventos: FALLBACK.EVENTOS.map((e) => ({ ...e })),
    reviews: [...FALLBACK.RESENAS_INICIALES],
    reglasMongo: FALLBACK.REGLAS_MONGO_INICIALES.map((r) => JSON.parse(JSON.stringify(r))),
    nextBoletaNum: 100512
  };

  const el = {
    branchSelect: document.getElementById("branch-select"),
    headerSearchForm: document.getElementById("header-search-form"),
    headerSearchInput: document.getElementById("header-search-input"),
    quickCatsGrid: document.getElementById("quick-cats-grid"),
    bannerSlides: document.getElementById("banner-slides"),
    bannerPrev: document.getElementById("banner-prev"),
    bannerNext: document.getElementById("banner-next"),
    bannerDots: document.getElementById("banner-dots"),
    heroBranchName: document.getElementById("hero-branch-name"),
    heroCatanStock: document.getElementById("hero-catan-stock"),
    heroAddCatan: document.getElementById("hero-add-catan"),
    catalogBranchLabel: document.getElementById("catalog-branch-label"),
    searchInput: document.getElementById("search-input"),
    playersFilter: document.getElementById("players-filter"),
    sortSelect: document.getElementById("sort-select"),
    criticalOnly: document.getElementById("critical-only"),
    categoryPills: document.getElementById("category-pills"),
    resultsCount: document.getElementById("results-count"),
    productsGrid: document.getElementById("products-grid"),
    eventFilters: document.getElementById("event-filters"),
    eventsGrid: document.getElementById("events-grid"),
    navCreateTournament: document.getElementById("nav-create-tournament"),
    tabCreateTournament: document.getElementById("tab-create-tournament"),
    eventCreatePanel: document.getElementById("event-create-panel"),
    eventCreateForm: document.getElementById("event-create-form"),
    eventCancelCreateBtn: document.getElementById("event-cancel-create-btn"),
    eventResetCreateBtn: document.getElementById("event-reset-create-btn"),
    eventNewName: document.getElementById("event-new-name"),
    eventNewCategory: document.getElementById("event-new-category"),
    eventNewBranch: document.getElementById("event-new-branch"),
    eventNewDate: document.getElementById("event-new-date"),
    eventNewHours: document.getElementById("event-new-hours"),
    eventNewCapacity: document.getElementById("event-new-capacity"),
    eventNewDesc: document.getElementById("event-new-desc"),
    mongoSearchInput: document.getElementById("mongo-search-input"),
    mongo4Plus: document.getElementById("mongo-4plus"),
    mongoDeleteInactiveBtn: document.getElementById("mongo-delete-inactive-btn"),
    mongoOpenCreateBtn: document.getElementById("mongo-open-create-btn"),
    mongoCreateForm: document.getElementById("mongo-create-form"),
    mongoCancelCreateBtn: document.getElementById("mongo-cancel-create-btn"),
    mongoNewId: document.getElementById("mongo-new-id"),
    mongoNewGame: document.getElementById("mongo-new-game"),
    mongoNewEvent: document.getElementById("mongo-new-event"),
    mongoNewMin: document.getElementById("mongo-new-min"),
    mongoNewMax: document.getElementById("mongo-new-max"),
    mongoNewRules: document.getElementById("mongo-new-rules"),
    rulesGrid: document.getElementById("rules-grid"),
    branchesGrid: document.getElementById("branches-grid"),
    reviewFilters: document.getElementById("review-filters"),
    reviewsGrid: document.getElementById("reviews-grid"),
    reviewForm: document.getElementById("review-form"),
    reviewAuthor: document.getElementById("review-author"),
    reviewType: document.getElementById("review-type"),
    reviewTitle: document.getElementById("review-title"),
    reviewMessage: document.getElementById("review-message"),
    cartCount: document.getElementById("cart-count"),
    openCartBtn: document.getElementById("open-cart-btn"),
    closeCartBtn: document.getElementById("close-cart-btn"),
    cartBackdrop: document.getElementById("cart-backdrop"),
    cartDrawer: document.getElementById("cart-drawer"),
    cartBranchInfo: document.getElementById("cart-branch-info"),
    cartItems: document.getElementById("cart-items"),
    cartFooter: document.getElementById("cart-footer"),
    cartSubtotal: document.getElementById("cart-subtotal"),
    paymentMethodSelect: document.getElementById("payment-method-select"),
    checkoutBtn: document.getElementById("checkout-btn"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalContent: document.getElementById("modal-content"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    toast: document.getElementById("toast"),
    menuToggle: document.getElementById("menu-toggle"),
    mobileNav: document.getElementById("mobile-nav")
  };

  function loadStoredObj(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveEnrolledMap() {
    try {
      localStorage.setItem("top7_enrolled_map", JSON.stringify(state.enrolledMap));
    } catch {
      // Ignorar
    }
  }

  function formatCLP(value) {
    return "$" + Number(value).toLocaleString("es-CL");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getActiveBranch() {
    return state.sucursales.find((b) => b.id === state.branchId) || state.sucursales[0];
  }

  function getProductStock(product) {
    if (!product || !product.stockPorSucursal) return 0;
    const raw = product.stockPorSucursal[state.branchId] ?? product.stockPorSucursal[String(state.branchId)];
    return Math.max(0, Number(raw || 0));
  }

  let toastTimer = null;
  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = String(message || "");
    el.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 3400);
  }

  function openModal(html) {
    el.modalContent.innerHTML = html;
    el.modalBackdrop.hidden = false;
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
  }

  async function apiRequest(url, options = {}) {
    const resp = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `Error HTTP ${resp.status}`);
    }
    return data;
  }

  async function bootstrapData() {
    if (window.location.protocol === "file:") {
      state.apiOnline = false;
      return;
    }

    try {
      await apiRequest("/api/health");
      const [sucursales, productos, metodos, eventos, resenas, reglas] = await Promise.all([
        apiRequest("/api/sql/sucursales"),
        apiRequest("/api/sql/productos"),
        apiRequest("/api/sql/metodos-pago"),
        apiRequest("/api/sql/eventos"),
        apiRequest("/api/sql/resenas"),
        apiRequest("/api/mongo/reglas")
      ]);

      state.apiOnline = true;
      state.sucursales = sucursales.map((s) => ({
        ...s,
        destacado:
          s.id === 1
            ? "Casa matriz · Mesas de torneo TCG y biblioteca abierta"
            : s.id === 2
              ? "Zona costa · Talleres de rol y noches familiares"
              : "Sede sur · Clasificatorios regionales y maratones",
        telefono: s.numero_contacto,
        email: s.email_contacto
      }));
      state.productos = productos;
      state.metodosPago = metodos;
      state.eventos = eventos.map((ev) => ({
        ...ev,
        sucursalId: ev.sucursal_id,
        sucursalNombre: ev.sucursal_nombre,
        cupoMaximo: ev.cupo_maximo
      }));
      state.reviews = resenas;
      state.reglasMongo = reglas;
    } catch {
      state.apiOnline = false;
    }
  }

  let mongoReqSeq = 0;
  async function refreshMongoRules() {
    if (!state.apiOnline) {
      renderRules();
      return;
    }
    const seq = ++mongoReqSeq;
    const params = new URLSearchParams();
    if (state.mongoSearch.trim()) params.set("juego", state.mongoSearch.trim());
    if (state.mongoFourPlus) params.set("min_jugadores_max", "4");
    const qs = params.toString();
    const reglas = await apiRequest(`/api/mongo/reglas${qs ? `?${qs}` : ""}`);
    if (seq !== mongoReqSeq) return;
    state.reglasMongo = reglas;
    renderRules();
  }

  function initSelectors() {
    el.branchSelect.innerHTML = state.sucursales
      .map((b) => `<option value="${b.id}">${escapeHtml(b.nombre.replace("Top 7 ", ""))}</option>`)
      .join("");
    el.branchSelect.value = String(state.branchId);

    if (el.eventNewBranch) {
      el.eventNewBranch.innerHTML = state.sucursales
        .map((b) => `<option value="${b.id}">${escapeHtml(b.nombre)}</option>`)
        .join("");
      el.eventNewBranch.value = String(state.branchId);
    }

    if (el.eventNewDate && !el.eventNewDate.value) {
      el.eventNewDate.value = "2026-12-19";
    }

    el.paymentMethodSelect.innerHTML = state.metodosPago
      .map((m) => `<option value="${m.id}">${escapeHtml(m.nombre)}</option>`)
      .join("");

    el.categoryPills.innerHTML = FALLBACK.CATEGORIAS_PRODUCTO.map(
      (cat) => `
        <button type="button" class="pill ${cat === state.category ? "is-active" : ""}" data-cat="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>
      `
    ).join("");
  }

  function updateBranchLabels() {
    const branch = getActiveBranch();
    el.heroBranchName.textContent = branch.nombre.replace("Top 7 ", "");
    el.catalogBranchLabel.textContent = branch.nombre;
    el.cartBranchInfo.textContent = `Retiro en ${branch.nombre}`;

    const catan = state.productos.find((p) => p.id === 1);
    if (catan) {
      const stock = getProductStock(catan);
      el.heroCatanStock.textContent = stock > 0 ? `${stock} un. disponibles` : "Sin stock";
      el.heroCatanStock.className = stock > 0 ? "stock-ok" : "stock-out";
      el.heroAddCatan.disabled = stock <= 0;
    }
  }

  function renderCatalog() {
    const query = state.search.trim().toLowerCase();

    const filtered = state.productos.filter((p) => {
      if (state.category !== "Todas" && p.categoria !== state.category) return false;

      if (state.players !== "all") {
        const target = Number(state.players);
        if (p.minJugadores === null || p.maxJugadores === null) return false;
        if (target === 1 && p.minJugadores > 1) return false;
        if (target === 2 && (p.minJugadores > 2 || p.maxJugadores < 2)) return false;
        if (target === 4 && p.maxJugadores < 4) return false;
        if (target === 6 && p.maxJugadores < 6) return false;
      }

      if (state.criticalOnly && getProductStock(p) > p.stockMinimo) return false;

      if (query) {
        const hay = `${p.nombre} ${p.sku} ${p.marca} ${p.editorial} ${p.categoria} ${p.descripcion}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.sort === "price-asc") return a.precio - b.precio;
      if (state.sort === "price-desc") return b.precio - a.precio;
      if (state.sort === "name") return a.nombre.localeCompare(b.nombre, "es");
      return Number(b.destacado) - Number(a.destacado) || a.id - b.id;
    });

    el.resultsCount.textContent = `${filtered.length} ${filtered.length === 1 ? "producto" : "productos"}`;

    if (filtered.length === 0) {
      el.productsGrid.innerHTML = `
        <div class="empty-state">
          <strong>No encontramos productos con esos filtros.</strong>
          <p>Prueba cambiando la categoría, cantidad de jugadores o término de búsqueda.</p>
        </div>
      `;
      return;
    }

    el.productsGrid.innerHTML = filtered
      .map((p) => {
        const stock = getProductStock(p);
        const themeClass = CATEGORY_THEME[p.categoria] || "cat-theme-accesorios";
        const catIcon = CATEGORY_ICON[p.categoria] || "casino";
        let stockBadge = `<span class="stock-badge stock-badge--ok">${stock} en stock</span>`;
        if (stock === 0) {
          stockBadge = `<span class="stock-badge stock-badge--out">Agotado</span>`;
        } else if (stock <= p.stockMinimo) {
          stockBadge = `<span class="stock-badge stock-badge--low">Últimas ${stock} un.</span>`;
        }

        const playersText =
          p.minJugadores && p.maxJugadores
            ? p.minJugadores === p.maxJugadores
              ? `${p.minJugadores} jug.`
              : `${p.minJugadores}-${p.maxJugadores} jug.`
            : "Universal";

        return `
          <article class="product-card">
            <div>
              <div class="product-card__banner ${themeClass}">
                <span class="product-card__cat-wrap">
                  <span class="material-symbols-outlined icon-sm" aria-hidden="true">${catIcon}</span>
                  <span class="product-card__cat">${escapeHtml(p.categoria)}</span>
                </span>
                <span class="product-card__sku">${escapeHtml(p.sku)}</span>
              </div>
              <h3 style="margin-top: 12px;">${escapeHtml(p.nombre)}</h3>
              <p class="product-card__desc">${escapeHtml(p.descripcion)}</p>
              <div class="product-card__specs">
                <span class="spec-chip">${escapeHtml(playersText)}</span>
                <span class="spec-chip">${escapeHtml(p.idioma)}</span>
                <span class="spec-chip">${escapeHtml(p.marca)}</span>
              </div>
            </div>

            <div class="product-card__footer">
              <div class="product-card__price-row">
                <span class="product-price">${formatCLP(p.precio)}</span>
                ${stockBadge}
              </div>
              <button
                type="button"
                class="btn btn--primary btn--sm btn--full"
                data-add-id="${p.id}"
                ${stock === 0 ? "disabled" : ""}
              >
                <span class="material-symbols-outlined icon-sm" aria-hidden="true">${stock === 0 ? "block" : "add_shopping_cart"}</span>
                <span>${stock === 0 ? "Sin stock en esta sede" : "Agregar al carrito"}</span>
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderEvents() {
    const filtered = state.eventos.filter(
      (ev) => state.eventCategory === "Todas" || ev.categoria === state.eventCategory
    );

    if (filtered.length === 0) {
      el.eventsGrid.innerHTML = `
        <div class="empty-state">
          <strong>No hay eventos programados en esta categoría por ahora.</strong>
          <p>Prueba otra categoría o publica un nuevo torneo con el botón "Crear torneo".</p>
        </div>
      `;
      return;
    }

    el.eventsGrid.innerHTML = filtered
      .map((ev) => {
        const isEnrolled = Boolean(state.enrolledMap[String(ev.id)]);
        const pct = Math.min(100, Math.round((ev.inscritos / ev.cupoMaximo) * 100));
        const remaining = Math.max(0, ev.cupoMaximo - ev.inscritos);

        return `
          <article class="event-card">
            <div>
              <div class="event-card__top">
                <span class="tag tag--amber">${escapeHtml(ev.categoria)}</span>
                <span class="event-card__date">${escapeHtml(ev.fecha)}</span>
              </div>
              <h3 style="margin-top: 12px;">${escapeHtml(ev.nombre)}</h3>
              <p>${escapeHtml(ev.descripcion)}</p>
              <div class="event-meta">
                <span><span class="material-symbols-outlined" aria-hidden="true">location_on</span> ${escapeHtml(ev.sucursalNombre)}</span>
                <span><span class="material-symbols-outlined" aria-hidden="true">schedule</span> ${escapeHtml(ev.horario)} hrs</span>
              </div>
            </div>

            <div>
              <div class="capacity-bar" aria-hidden="true">
                <div class="capacity-bar__fill" style="width: ${pct}%"></div>
              </div>
              <div class="capacity-label">
                <span>${ev.inscritos} / ${ev.cupoMaximo} inscritos</span>
                <span>${remaining} cupos libres</span>
              </div>
              <button
                type="button"
                class="btn ${isEnrolled ? "btn--outline" : "btn--accent"} btn--sm btn--full"
                style="margin-top: 12px;"
                data-event-id="${ev.id}"
                ${!isEnrolled && remaining === 0 ? "disabled" : ""}
              >
                ${
                  isEnrolled
                    ? `<span class="material-symbols-outlined icon-sm" aria-hidden="true">check_circle</span><span>Inscrito (Cancelar cupo)</span>`
                    : remaining === 0
                      ? "Cupos agotados"
                      : `<span class="material-symbols-outlined icon-sm" aria-hidden="true">event_available</span><span>Reservar mi cupo</span>`
                }
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function extractRuleBullets(doc) {
    const bullets = [];
    if (Array.isArray(doc.reglas_personalizadas)) bullets.push(...doc.reglas_personalizadas);
    if (Array.isArray(doc.reglas_especiales)) bullets.push(...doc.reglas_especiales);
    if (doc.Descripcion) bullets.push(doc.Descripcion);
    if (doc.puntos_victoria_para_ganar) {
      bullets.push(`Victoria: ${doc.puntos_victoria_para_ganar} puntos · Turno máx: ${doc.tiempo_maximo_turno_segundos || 90}s`);
    }
    if (doc.configuracion_mapa?.descripcion_ladron) {
      bullets.push(doc.configuracion_mapa.descripcion_ladron);
    }
    if (Array.isArray(doc.expansiones_permitidas)) {
      bullets.push(`Expansiones permitidas: ${doc.expansiones_permitidas.join(", ")}`);
    }
    if (Array.isArray(doc.cartas_baneadas)) {
      bullets.push(`Cartas baneadas: ${doc.cartas_baneadas.join(", ")}`);
    }
    if (doc.penalizacion_no_decir_uno) {
      bullets.push(`Penalización: ${doc.penalizacion_no_decir_uno}`);
    }
    return bullets.length ? bullets : ["Documento sin puntos detallados."];
  }

  function renderRules() {
    const query = state.mongoSearch.trim().toLowerCase();
    const docs = state.reglasMongo.filter((d) => {
      if (query && !String(d.juego || "").toLowerCase().includes(query)) {
        return false;
      }
      if (state.mongoFourPlus && !(d.jugadores && Number(d.jugadores.maximo) >= 4)) {
        return false;
      }
      return true;
    });

    if (docs.length === 0) {
      el.rulesGrid.innerHTML = `
        <div class="empty-state">
          <strong>No hay reglamentos que coincidan con tu búsqueda.</strong>
          <p>Prueba cambiando el juego o crea una nueva regla con el botón "Nueva regla".</p>
        </div>
      `;
      return;
    }

    el.rulesGrid.innerHTML = docs
      .map((doc) => {
        const isActive = doc.activo !== false;
        const jug =
          doc.jugadores && doc.jugadores.minimo != null && doc.jugadores.maximo != null
            ? doc.jugadores.minimo === doc.jugadores.maximo
              ? `${doc.jugadores.minimo} jug.`
              : `${doc.jugadores.minimo}-${doc.jugadores.maximo} jug.`
            : doc.jugadores_texto || "General";
        const titulo = doc.formato ? `${doc.juego} (${doc.formato})` : doc.juego || doc._id;
        const pushField = Array.isArray(doc.reglas_especiales) ? "reglas_especiales" : "reglas_personalizadas";
        const bullets = extractRuleBullets(doc);

        return `
          <article class="rule-card ${isActive ? "" : "is-inactive"}">
            <div>
              <div class="rule-card__top">
                <span class="rule-card__type">${escapeHtml(doc.tipo_evento || doc.categoria || "Reglamento de tienda")}</span>
                <span class="rule-card__id">${escapeHtml(doc._id)}</span>
              </div>
              <div class="rule-card__head">
                <h3>${escapeHtml(titulo)}</h3>
                <span class="spec-chip">${escapeHtml(jug)}</span>
              </div>
              <ul>
                ${bullets.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
              </ul>
            </div>

            <div class="rule-card__actions">
              <button type="button" class="btn btn--outline btn--xs" data-mongo-push="${escapeHtml(doc._id)}" data-push-field="${pushField}">
                <span class="material-symbols-outlined icon-xs" aria-hidden="true">playlist_add</span>
                <span>Agregar punto</span>
              </button>
              <button type="button" class="btn btn--outline btn--xs" data-mongo-toggle="${escapeHtml(doc._id)}" data-active="${isActive}">
                <span class="material-symbols-outlined icon-xs" aria-hidden="true">${isActive ? "pause_circle" : "play_circle"}</span>
                <span>${isActive ? "Archivar" : "Reactivar"}</span>
              </button>
              <button type="button" class="btn btn--outline btn--xs" data-mongo-delete="${escapeHtml(doc._id)}">
                <span class="material-symbols-outlined icon-xs" aria-hidden="true">delete</span>
                <span>Eliminar</span>
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderBranches() {
    el.branchesGrid.innerHTML = state.sucursales
      .map((b) => {
        const isSelected = b.id === state.branchId;
        return `
          <article class="branch-card ${isSelected ? "is-selected" : ""}">
            <div>
              <span class="branch-card__region">${escapeHtml(b.region)}</span>
              <h3>${escapeHtml(b.nombre)}</h3>
              <p style="margin: 0; color: var(--muted); font-size: 0.88rem;">${escapeHtml(b.destacado || "")}</p>
              <ul class="branch-card__info">
                <li><span class="material-symbols-outlined" aria-hidden="true">location_on</span><span>${escapeHtml(b.direccion)}, ${escapeHtml(b.comuna)}</span></li>
                <li><span class="material-symbols-outlined" aria-hidden="true">schedule</span><span>${escapeHtml(b.horario)}</span></li>
                <li><span class="material-symbols-outlined" aria-hidden="true">call</span><span>${escapeHtml(b.telefono)}</span></li>
                <li><span class="material-symbols-outlined" aria-hidden="true">mail</span><span>${escapeHtml(b.email)}</span></li>
              </ul>
            </div>

            <div class="branch-team">
              <h4>Equipo en sala</h4>
              <div class="team-chips">
                ${(b.equipo || [])
                  .map((m) => `<span class="team-chip">${escapeHtml(m.nombre)} · ${escapeHtml(m.cargo)}</span>`)
                  .join("")}
              </div>
              <button
                type="button"
                class="btn ${isSelected ? "btn--outline" : "btn--primary"} btn--sm btn--full"
                style="margin-top: 14px;"
                data-select-branch="${b.id}"
              >
                ${
                  isSelected
                    ? `<span class="material-symbols-outlined icon-sm" aria-hidden="true">check_circle</span><span>Sucursal seleccionada</span>`
                    : `<span class="material-symbols-outlined icon-sm" aria-hidden="true">storefront</span><span>Ver stock de esta sucursal</span>`
                }
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderReviews() {
    const filtered = state.reviews.filter(
      (r) => state.reviewType === "Todas" || r.tipo === state.reviewType
    );

    if (filtered.length === 0) {
      el.reviewsGrid.innerHTML = `
        <div class="empty-state">
          <strong>Aún no hay reseñas en esta categoría.</strong>
          <p>Sé el primero en compartir tu experiencia usando el formulario.</p>
        </div>
      `;
      return;
    }

    el.reviewsGrid.innerHTML = filtered
      .map(
        (r) => `
          <article class="review-card">
            <span class="review-card__type">${escapeHtml(r.tipo)}</span>
            <h3>${escapeHtml(r.titulo || "Opinión de cliente")}</h3>
            <p>“${escapeHtml(r.mensaje)}”</p>
            <div class="review-card__author">— ${escapeHtml(r.autor)}</div>
          </article>
        `
      )
      .join("");
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
    el.cartCount.textContent = String(totalCount);

    if (state.cart.length === 0) {
      el.cartItems.innerHTML = `
        <div class="cart-empty">
          <strong>Tu carrito está vacío</strong>
          <p>Agrega juegos o accesorios del catálogo para simular tu compra y reservar retiro en sucursal.</p>
        </div>
      `;
      el.cartSubtotal.textContent = "$0";
      el.checkoutBtn.disabled = true;
      return;
    }

    el.checkoutBtn.disabled = false;
    let subtotal = 0;

    el.cartItems.innerHTML = state.cart
      .map((item) => {
        const product = state.productos.find((p) => p.id === item.productId);
        if (!product) return "";
        const lineTotal = product.precio * item.qty;
        subtotal += lineTotal;
        const maxStock = getProductStock(product);

        return `
          <div class="cart-item">
            <div>
              <h4>${escapeHtml(product.nombre)}</h4>
              <small>${formatCLP(product.precio)} c/u · Máx. ${maxStock} en sede</small>
            </div>
            <div class="qty-controls">
              <button type="button" data-cart-dec="${product.id}" aria-label="Disminuir cantidad">−</button>
              <strong>${item.qty}</strong>
              <button type="button" data-cart-inc="${product.id}" aria-label="Aumentar cantidad">+</button>
            </div>
          </div>
        `;
      })
      .join("");

    el.cartSubtotal.textContent = formatCLP(subtotal);
  }

  function addToCart(productId) {
    const product = state.productos.find((p) => p.id === productId);
    if (!product) return;

    const available = getProductStock(product);
    const existing = state.cart.find((c) => c.productId === productId);
    const currentQty = existing ? existing.qty : 0;

    if (currentQty + 1 > available) {
      showToast(`Stock insuficiente de ${product.nombre} en esta sucursal (${available} disp.).`);
      return;
    }

    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ productId, qty: 1 });
    }

    renderCart();
    showToast(`Agregado: ${product.nombre}`);
  }

  function openCart() {
    el.cartBackdrop.hidden = false;
    el.cartDrawer.hidden = false;
  }

  function closeCart() {
    el.cartBackdrop.hidden = true;
    el.cartDrawer.hidden = true;
  }

  function selectCategory(cat, scrollToCatalog = false) {
    state.category = cat;
    el.categoryPills.querySelectorAll(".pill").forEach((p) => {
      p.classList.toggle("is-active", p.dataset.cat === cat);
    });
    if (el.quickCatsGrid) {
      el.quickCatsGrid.querySelectorAll("[data-quick-cat]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.quickCat === cat);
      });
    }
    renderCatalog();
    if (scrollToCatalog) {
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
    }
  }

  let currentSlide = 0;
  function showBannerSlide(index) {
    if (!el.bannerSlides) return;
    const slides = el.bannerSlides.querySelectorAll(".banner-slide");
    const dots = el.bannerDots ? el.bannerDots.querySelectorAll("button") : [];
    if (!slides.length) return;

    currentSlide = (index + slides.length) % slides.length;
    slides.forEach((s, idx) => s.classList.toggle("is-active", idx === currentSlide));
    dots.forEach((d, idx) => d.classList.toggle("is-active", idx === currentSlide));
  }

  function switchBranch(newBranchId) {
    state.branchId = Number(newBranchId);
    el.branchSelect.value = String(state.branchId);
    if (el.eventNewBranch) {
      el.eventNewBranch.value = String(state.branchId);
    }

    state.cart = state.cart
      .map((item) => {
        const product = state.productos.find((p) => p.id === item.productId);
        const maxStock = product ? getProductStock(product) : 0;
        return { ...item, qty: Math.min(item.qty, maxStock) };
      })
      .filter((item) => item.qty > 0);

    updateBranchLabels();
    renderCatalog();
    renderBranches();
    renderCart();
    showToast(`Sucursal cambiada a ${getActiveBranch().nombre}`);
  }

  // --- EVENT LISTENERS ---
  el.branchSelect.addEventListener("change", (e) => switchBranch(e.target.value));

  el.heroAddCatan.addEventListener("click", () => {
    addToCart(1);
    openCart();
  });

  el.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    if (el.headerSearchInput && el.headerSearchInput.value !== state.search) {
      el.headerSearchInput.value = state.search;
    }
    renderCatalog();
  });

  if (el.headerSearchInput) {
    el.headerSearchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      el.searchInput.value = state.search;
      renderCatalog();
    });
  }

  if (el.headerSearchForm) {
    el.headerSearchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      state.search = el.headerSearchInput.value;
      el.searchInput.value = state.search;
      renderCatalog();
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
    });
  }

  document.addEventListener("click", (e) => {
    const quickBtn = e.target.closest("[data-quick-cat]");
    if (!quickBtn) return;
    if (quickBtn.tagName === "A") e.preventDefault();
    selectCategory(quickBtn.dataset.quickCat, true);
  });

  let bannerTimer = null;
  function resetBannerTimer() {
    if (bannerTimer) clearInterval(bannerTimer);
    bannerTimer = setInterval(() => showBannerSlide(currentSlide + 1), 6500);
  }

  if (el.bannerPrev) {
    el.bannerPrev.addEventListener("click", () => {
      showBannerSlide(currentSlide - 1);
      resetBannerTimer();
    });
  }
  if (el.bannerNext) {
    el.bannerNext.addEventListener("click", () => {
      showBannerSlide(currentSlide + 1);
      resetBannerTimer();
    });
  }
  if (el.bannerDots) {
    el.bannerDots.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-slide]");
      if (!dot) return;
      showBannerSlide(Number(dot.dataset.slide));
      resetBannerTimer();
    });
  }
  resetBannerTimer();

  el.playersFilter.addEventListener("change", (e) => {
    state.players = e.target.value;
    renderCatalog();
  });

  el.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderCatalog();
  });

  el.criticalOnly.addEventListener("change", (e) => {
    state.criticalOnly = e.target.checked;
    renderCatalog();
  });

  el.categoryPills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    selectCategory(btn.dataset.cat, false);
  });

  el.productsGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add-id]");
    if (!btn) return;
    addToCart(Number(btn.dataset.addId));
  });

  const MONTH_LABELS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  function formatEventDate(isoDate) {
    if (!isoDate || !isoDate.includes("-")) return isoDate || "Por confirmar";
    const [year, month, day] = isoDate.split("-");
    const monthName = MONTH_LABELS[Number(month) - 1] || month;
    return `${Number(day)} ${monthName} ${year}`;
  }

  function setEventTab(tabMode, scrollIntoView = false) {
    const isCreate = tabMode === "create";
    el.eventFilters.querySelectorAll(".pill").forEach((p) => p.classList.remove("is-active"));

    if (isCreate) {
      if (el.tabCreateTournament) el.tabCreateTournament.classList.add("is-active");
      if (el.eventCreatePanel) el.eventCreatePanel.hidden = false;
      el.eventsGrid.hidden = true;
    } else {
      state.eventCategory = tabMode;
      const targetPill = el.eventFilters.querySelector(`[data-event-cat="${tabMode}"]`);
      if (targetPill) targetPill.classList.add("is-active");
      if (el.eventCreatePanel) el.eventCreatePanel.hidden = true;
      el.eventsGrid.hidden = false;
      renderEvents();
    }

    if (scrollIntoView) {
      document.getElementById("eventos").scrollIntoView({ behavior: "smooth" });
    }
  }

  el.eventFilters.addEventListener("click", (e) => {
    const createBtn = e.target.closest("[data-event-tab='create']");
    if (createBtn) {
      setEventTab("create");
      return;
    }

    const btn = e.target.closest("[data-event-cat]");
    if (!btn) return;
    setEventTab(btn.dataset.eventCat);
  });

  if (el.navCreateTournament) {
    el.navCreateTournament.addEventListener("click", (e) => {
      e.preventDefault();
      setEventTab("create", true);
    });
  }

  if (el.eventCancelCreateBtn) {
    el.eventCancelCreateBtn.addEventListener("click", () => {
      setEventTab(state.eventCategory || "Todas");
    });
  }

  if (el.eventResetCreateBtn && el.eventCreateForm) {
    el.eventResetCreateBtn.addEventListener("click", () => {
      el.eventCreateForm.reset();
      if (el.eventNewBranch) el.eventNewBranch.value = String(state.branchId);
      if (el.eventNewDate) el.eventNewDate.value = "2026-12-19";
    });
  }

  if (el.eventCreateForm) {
    el.eventCreateForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nombre = el.eventNewName.value.trim();
      const categoria = el.eventNewCategory.value;
      const sucursalId = Number(el.eventNewBranch.value) || state.branchId;
      const branch = state.sucursales.find((b) => b.id === sucursalId) || getActiveBranch();
      const fechaIso = el.eventNewDate.value || "2026-12-19";
      const fecha = formatEventDate(fechaIso);
      const horario = el.eventNewHours.value.trim() || "19:00 - 23:00";
      const cupoMaximo = Math.max(2, Number(el.eventNewCapacity.value) || 16);
      const descripcion = el.eventNewDesc.value.trim();

      if (!nombre || !descripcion) return;

      try {
        if (state.apiOnline) {
          const created = await apiRequest("/api/sql/eventos", {
            method: "POST",
            body: JSON.stringify({
              nombre,
              categoria,
              sucursal_id: branch.id,
              fecha: fechaIso,
              horario,
              cupo_maximo: cupoMaximo,
              descripcion
            })
          });
          state.eventos.unshift({
            ...created,
            sucursalId: created.sucursal_id,
            sucursalNombre: created.sucursal_nombre,
            cupoMaximo: created.cupo_maximo
          });
        } else {
          const newId = state.eventos.reduce((max, ev) => Math.max(max, ev.id), 0) + 1;
          state.eventos.unshift({
            id: newId,
            nombre,
            categoria,
            sucursalId: branch.id,
            sucursalNombre: branch.nombre,
            fecha,
            horario,
            cupoMaximo,
            inscritos: 0,
            descripcion
          });
        }

        el.eventCreateForm.reset();
        if (el.eventNewBranch) el.eventNewBranch.value = String(state.branchId);
        if (el.eventNewDate) el.eventNewDate.value = "2026-12-19";

        setEventTab(categoria);
        showToast(`Torneo "${nombre}" publicado en ${branch.nombre}.`);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  el.eventsGrid.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-event-id]");
    if (!btn) return;
    const evId = Number(btn.dataset.eventId);
    const ev = state.eventos.find((item) => item.id === evId);
    if (!ev) return;

    const existingInsc = state.enrolledMap[String(evId)];
    try {
      if (existingInsc) {
        if (state.apiOnline) {
          if (typeof existingInsc === "number") {
            try {
              await apiRequest(`/api/sql/inscripciones/${existingInsc}`, { method: "DELETE" });
              ev.inscritos = Math.max(0, ev.inscritos - 1);
              showToast(`Inscripción cancelada en ${ev.nombre}`);
            } catch (delErr) {
              if (/no encontrada/i.test(delErr.message)) {
                showToast("La inscripción previa ya no estaba vigente; cupo liberado.");
              } else {
                throw delErr;
              }
            }
          } else {
            showToast(`Estado de inscripción sincronizado en ${ev.nombre}`);
          }
        } else {
          ev.inscritos = Math.max(0, ev.inscritos - 1);
          showToast(`Inscripción cancelada en ${ev.nombre}`);
        }
        delete state.enrolledMap[String(evId)];
        saveEnrolledMap();
        renderEvents();
        return;
      }

      if (ev.inscritos >= ev.cupoMaximo) return;

      if (state.apiOnline) {
        const res = await apiRequest(`/api/sql/eventos/${evId}/inscripciones`, {
          method: "POST",
          body: JSON.stringify({ asistio: "N" })
        });
        state.enrolledMap[String(evId)] = res.inscripcion_id;
        ev.inscritos = res.inscritos_actuales;
      } else {
        state.enrolledMap[String(evId)] = true;
        ev.inscritos += 1;
      }

      saveEnrolledMap();
      renderEvents();
      openModal(`
        <span class="eyebrow eyebrow--dark">Cupo confirmado</span>
        <h3 id="modal-title" style="margin: 0 0 8px; font-family: var(--font-display);">¡Nos vemos en ${escapeHtml(ev.nombre)}!</h3>
        <p style="margin: 0 0 14px; color: var(--muted);">Tu inscripción quedó registrada para este evento presencial.</p>
        <div class="receipt-box">
          <div class="receipt-line"><span>Sucursal</span><strong>${escapeHtml(ev.sucursalNombre)}</strong></div>
          <div class="receipt-line"><span>Fecha</span><strong>${escapeHtml(ev.fecha)}</strong></div>
          <div class="receipt-line"><span>Horario</span><strong>${escapeHtml(ev.horario)} hrs</strong></div>
          <div class="receipt-line"><span>Categoría</span><strong>${escapeHtml(ev.categoria)}</strong></div>
        </div>
        <button type="button" class="btn btn--primary btn--full" id="modal-ok-btn">Listo</button>
      `);
    } catch (err) {
      showToast(err.message);
    } finally {
      el.checkoutBtn.disabled = state.cart.length === 0;
    }
  });

  // MongoDB CRUD listeners (Reglas de torneo)
  el.mongoSearchInput.addEventListener("input", (e) => {
    state.mongoSearch = e.target.value;
    refreshMongoRules().catch((err) => showToast(err.message));
  });

  el.mongo4Plus.addEventListener("change", (e) => {
    state.mongoFourPlus = e.target.checked;
    refreshMongoRules().catch((err) => showToast(err.message));
  });

  el.mongoOpenCreateBtn.addEventListener("click", () => {
    el.mongoCreateForm.hidden = !el.mongoCreateForm.hidden;
  });

  el.mongoCancelCreateBtn.addEventListener("click", () => {
    el.mongoCreateForm.hidden = true;
  });

  el.mongoCreateForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const lines = el.mongoNewRules.value
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const minJug = Math.max(1, Number(el.mongoNewMin.value) || 2);
    const maxJug = Math.max(minJug, Number(el.mongoNewMax.value) || 4);

    const payload = {
      juego: el.mongoNewGame.value.trim(),
      tipo_evento: el.mongoNewEvent.value.trim() || "Torneo en Tienda",
      jugadores: {
        minimo: minJug,
        maximo: maxJug
      },
      reglas_personalizadas: lines.length ? lines : ["Regla oficial de tienda Top 7"],
      activo: true
    };
    if (el.mongoNewId.value.trim()) {
      payload._id = el.mongoNewId.value.trim();
    }

    try {
      if (state.apiOnline) {
        await apiRequest("/api/mongo/reglas", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        await refreshMongoRules();
      } else {
        payload._id = payload._id || `regla_local_${Date.now()}`;
        if (state.reglasMongo.some((d) => d._id === payload._id)) {
          showToast(`Ya existe un reglamento con el código '${payload._id}'.`);
          return;
        }
        state.reglasMongo.unshift(payload);
        renderRules();
      }
      el.mongoCreateForm.reset();
      el.mongoCreateForm.hidden = true;
      showToast("Regla guardada en el reglamento de tienda.");
    } catch (err) {
      showToast(err.message);
    } finally {
      el.checkoutBtn.disabled = state.cart.length === 0;
    }
  });

  el.mongoDeleteInactiveBtn.addEventListener("click", async () => {
    try {
      if (state.apiOnline) {
        const res = await apiRequest("/api/mongo/reglas/inactivas", { method: "DELETE" });
        await refreshMongoRules();
        showToast(`${res.eliminados} regla(s) archivada(s) eliminada(s).`);
      } else {
        const before = state.reglasMongo.length;
        state.reglasMongo = state.reglasMongo.filter((d) => d.activo !== false);
        renderRules();
        showToast(`${before - state.reglasMongo.length} regla(s) archivada(s) eliminada(s).`);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      el.checkoutBtn.disabled = state.cart.length === 0;
    }
  });

  el.rulesGrid.addEventListener("click", async (e) => {
    const pushBtn = e.target.closest("[data-mongo-push]");
    const toggleBtn = e.target.closest("[data-mongo-toggle]");
    const delBtn = e.target.closest("[data-mongo-delete]");

    try {
      if (pushBtn) {
        const id = pushBtn.dataset.mongoPush;
        const field = pushBtn.dataset.pushField || "reglas_personalizadas";
        const nueva = window.prompt(`Nuevo punto de reglamento para '${id}':`);
        if (!nueva || !nueva.trim()) return;

        if (state.apiOnline) {
          await apiRequest(`/api/mongo/reglas/${encodeURIComponent(id)}/push`, {
            method: "PATCH",
            body: JSON.stringify({ campo: field, valor: nueva.trim() })
          });
          await refreshMongoRules();
        } else {
          const doc = state.reglasMongo.find((d) => d._id === id);
          if (doc) {
            doc[field] = doc[field] || [];
            doc[field].push(nueva.trim());
            renderRules();
          }
        }
        showToast("Punto agregado al reglamento.");
      }

      if (toggleBtn) {
        const id = toggleBtn.dataset.mongoToggle;
        const currentActive = toggleBtn.dataset.active === "true";
        if (state.apiOnline) {
          await apiRequest(`/api/mongo/reglas/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: JSON.stringify({ activo: !currentActive })
          });
          await refreshMongoRules();
        } else {
          const doc = state.reglasMongo.find((d) => d._id === id);
          if (doc) {
            doc.activo = !currentActive;
            renderRules();
          }
        }
        showToast(!currentActive ? "Reglamento reactivado." : "Reglamento archivado.");
      }

      if (delBtn) {
        const id = delBtn.dataset.mongoDelete;
        if (state.apiOnline) {
          await apiRequest(`/api/mongo/reglas/${encodeURIComponent(id)}`, { method: "DELETE" });
          await refreshMongoRules();
        } else {
          state.reglasMongo = state.reglasMongo.filter((d) => d._id !== id);
          renderRules();
        }
        showToast(`Regla '${id}' eliminada.`);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      el.checkoutBtn.disabled = state.cart.length === 0;
    }
  });

  el.branchesGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-branch]");
    if (!btn) return;
    switchBranch(btn.dataset.selectBranch);
    document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
  });

  el.reviewFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-review-type]");
    if (!btn) return;
    state.reviewType = btn.dataset.reviewType;
    el.reviewFilters.querySelectorAll(".pill").forEach((p) => p.classList.remove("is-active"));
    btn.classList.add("is-active");
    renderReviews();
  });

  el.reviewForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      autor: el.reviewAuthor.value.trim(),
      tipo: el.reviewType.value,
      titulo: el.reviewTitle.value.trim(),
      mensaje: el.reviewMessage.value.trim()
    };

    if (!payload.autor || !payload.titulo || !payload.mensaje) return;

    try {
      if (state.apiOnline) {
        const created = await apiRequest("/api/sql/resenas", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        state.reviews.unshift(created);
      } else {
        state.reviews.unshift({ id: Date.now(), ...payload });
      }
      el.reviewForm.reset();
      if (state.reviewType !== "Todas" && state.reviewType !== payload.tipo) {
        state.reviewType = "Todas";
        el.reviewFilters.querySelectorAll(".pill").forEach((p) => {
          p.classList.toggle("is-active", p.dataset.reviewType === "Todas");
        });
      }
      renderReviews();
      showToast("¡Gracias! Tu reseña ha sido publicada.");
    } catch (err) {
      showToast(err.message);
    } finally {
      el.checkoutBtn.disabled = state.cart.length === 0;
    }
  });

  el.openCartBtn.addEventListener("click", openCart);
  el.closeCartBtn.addEventListener("click", closeCart);
  el.cartBackdrop.addEventListener("click", closeCart);

  el.cartItems.addEventListener("click", (e) => {
    const decBtn = e.target.closest("[data-cart-dec]");
    const incBtn = e.target.closest("[data-cart-inc]");

    if (decBtn) {
      const id = Number(decBtn.dataset.cartDec);
      const item = state.cart.find((c) => c.productId === id);
      if (item) {
        item.qty -= 1;
        if (item.qty <= 0) {
          state.cart = state.cart.filter((c) => c.productId !== id);
        }
        renderCart();
      }
    }

    if (incBtn) {
      const id = Number(incBtn.dataset.cartInc);
      addToCart(id);
    }
  });

  el.checkoutBtn.addEventListener("click", async () => {
    if (state.cart.length === 0 || el.checkoutBtn.disabled) return;

    const branch = getActiveBranch();
    const metodoPagoId = Number(el.paymentMethodSelect.value) || 5;
    const metodoPagoLabel =
      el.paymentMethodSelect.options[el.paymentMethodSelect.selectedIndex]?.textContent || "Webpay";

    el.checkoutBtn.disabled = true;
    try {
      let receipt;
      if (state.apiOnline) {
        receipt = await apiRequest("/api/sql/ventas", {
          method: "POST",
          body: JSON.stringify({
            sucursal_id: state.branchId,
            cliente_id: 1,
            metodo_pago_id: metodoPagoId,
            empleado_id: state.branchId === 1 ? 2 : state.branchId === 2 ? 6 : 10,
            items: state.cart.map((c) => ({ producto_id: c.productId, cantidad: c.qty }))
          })
        });
        state.productos = await apiRequest("/api/sql/productos");
      } else {
        const boleta = `B-${state.nextBoletaNum++}`;
        let total = 0;
        const detalle = [];
        for (const item of state.cart) {
          const product = state.productos.find((p) => p.id === item.productId);
          if (!product) continue;
          product.stockPorSucursal[state.branchId] -= item.qty;
          const sub = product.precio * item.qty;
          total += sub;
          detalle.push({ nombre: product.nombre, cantidad: item.qty, subtotal: sub });
        }
        receipt = {
          nro_boleta: boleta,
          sucursal: branch.nombre,
          direccion: branch.direccion,
          metodo_pago: metodoPagoLabel,
          total,
          detalle
        };
      }

      state.cart = [];
      closeCart();
      updateBranchLabels();
      renderCatalog();
      renderCart();

      openModal(`
        <span class="eyebrow eyebrow--dark">Compra confirmada</span>
        <h3 id="modal-title" style="margin: 0 0 8px; font-family: var(--font-display);">Boleta ${escapeHtml(receipt.nro_boleta)}</h3>
        <p style="margin: 0 0 12px; color: var(--muted);">
          Retiro reservado en <strong>${escapeHtml(receipt.sucursal)}</strong> (${escapeHtml(receipt.direccion)}).
        </p>
        <div class="receipt-box">
          ${receipt.detalle
            .map(
              (l) =>
                `<div class="receipt-line"><span>${l.cantidad}x ${escapeHtml(l.nombre)}</span><strong>${formatCLP(l.subtotal)}</strong></div>`
            )
            .join("")}
          <div class="receipt-line"><span>Medio de pago</span><span>${escapeHtml(receipt.metodo_pago)}</span></div>
          <div class="receipt-line receipt-total"><span>Total pagado</span><span>${formatCLP(receipt.total)}</span></div>
        </div>
        <button type="button" class="btn btn--primary btn--full" id="modal-ok-btn">Cerrar comprobante</button>
      `);
    } catch (err) {
      showToast(err.message);
    } finally {
      el.checkoutBtn.disabled = state.cart.length === 0;
    }
  });

  el.modalCloseBtn.addEventListener("click", closeModal);
  el.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === el.modalBackdrop || e.target.id === "modal-ok-btn") {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!el.modalBackdrop.hidden) {
      closeModal();
    } else if (!el.cartDrawer.hidden) {
      closeCart();
    }
  });

  el.menuToggle.addEventListener("click", () => {
    const isHidden = el.mobileNav.hidden;
    el.mobileNav.hidden = !isHidden;
    el.menuToggle.setAttribute("aria-expanded", String(isHidden));
  });

  el.mobileNav.addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      el.mobileNav.hidden = true;
      el.menuToggle.setAttribute("aria-expanded", "false");
    }
  });

  async function init() {
    await bootstrapData();
    initSelectors();
    updateBranchLabels();
    renderCatalog();
    renderEvents();
    renderRules();
    renderBranches();
    renderReviews();
    renderCart();
  }

  init();
})();
