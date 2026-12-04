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
    enrolledMap: loadStoredObj("top7_enrolled_map"), // { [eventoId]: inscripcionId | true }
    sucursales: FALLBACK.SUCURSALES.map((b) => ({ ...b })),
    metodosPago: FALLBACK.METODOS_PAGO.map((m, idx) => ({ id: idx + 1, nombre: m })),
    productos: FALLBACK.PRODUCTOS.map((p) => ({
      ...p,
      stockPorSucursal: { ...p.stockPorSucursal }
    })),
    eventos: FALLBACK.EVENTOS.map((e) => ({ ...e })),
    reviews: [...FALLBACK.RESENAS_INICIALES],
    reglasMongo: [],
    nextBoletaNum: 100512
  };

  const el = {
    apiStatusPill: document.getElementById("api-status-pill"),
    branchSelect: document.getElementById("branch-select"),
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

  function getActiveBranch() {
    return state.sucursales.find((b) => b.id === state.branchId) || state.sucursales[0];
  }

  function getProductStock(product) {
    if (!product || !product.stockPorSucursal) return 0;
    return product.stockPorSucursal[String(state.branchId)] ?? product.stockPorSucursal[state.branchId] ?? 0;
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 3000);
  }

  function openModal(htmlContent) {
    el.modalContent.innerHTML = htmlContent;
    el.modalBackdrop.hidden = false;
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
  }

  function mapFallbackRulesToMongoDocs() {
    return FALLBACK.REGLAS_COMUNIDAD.map((r) => ({
      _id: r.id,
      juego: r.juego,
      tipo_evento: r.tipo,
      jugadores_texto: r.jugadores,
      reglas_personalizadas: r.puntos,
      activo: true
    }));
  }

  async function bootstrapData() {
    if (window.location.protocol === "file:") {
      state.apiOnline = false;
      state.reglasMongo = mapFallbackRulesToMongoDocs();
      el.apiStatusPill.textContent = "Modo Offline (abre vía run_server.py para SQL + Mongo)";
      return;
    }

    try {
      const health = await apiRequest("/api/health");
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

      el.apiStatusPill.textContent = `API Activa · SQL (${health.sql.motor}) + Mongo (${health.mongo_reglas_torneo.motor})`;
    } catch {
      state.apiOnline = false;
      state.reglasMongo = mapFallbackRulesToMongoDocs();
      el.apiStatusPill.textContent = "Modo Offline (respaldo local)";
    }
  }

  async function refreshMongoRules() {
    if (!state.apiOnline) {
      renderRules();
      return;
    }
    const params = new URLSearchParams();
    if (state.mongoSearch.trim()) params.set("juego", state.mongoSearch.trim());
    if (state.mongoFourPlus) params.set("min_jugadores_max", "4");
    const qs = params.toString();
    state.reglasMongo = await apiRequest(`/api/mongo/reglas${qs ? `?${qs}` : ""}`);
    renderRules();
  }

  function initSelectors() {
    el.branchSelect.innerHTML = state.sucursales
      .map((b) => `<option value="${b.id}">${escapeHtml(b.nombre.replace("Top 7 ", ""))}</option>`)
      .join("");
    el.branchSelect.value = String(state.branchId);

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
                <span class="product-card__cat">${escapeHtml(p.categoria)}</span>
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
                ${stock === 0 ? "Sin stock en esta sede" : "Agregar al carrito"}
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
                <span>📍 ${escapeHtml(ev.sucursalNombre)}</span>
                <span>🕒 ${escapeHtml(ev.horario)} hrs</span>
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
                ${isEnrolled ? "✓ Inscrito (Cancelar cupo)" : remaining === 0 ? "Cupos agotados" : "Reservar mi cupo"}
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
    let docs = state.reglasMongo;
    if (!state.apiOnline) {
      docs = docs.filter((d) => {
        if (state.mongoSearch.trim() && !String(d.juego || "").toLowerCase().includes(state.mongoSearch.trim().toLowerCase())) {
          return false;
        }
        return true;
      });
    }

    if (docs.length === 0) {
      el.rulesGrid.innerHTML = `
        <div class="empty-state">
          <strong>No hay reglas que coincidan con la consulta MongoDB.</strong>
          <p>Ajusta los filtros o crea una nueva regla con el botón "+ Nueva regla".</p>
        </div>
      `;
      return;
    }

    el.rulesGrid.innerHTML = docs
      .map((doc) => {
        const isActive = doc.activo !== false;
        const jug = doc.jugadores
          ? `${doc.jugadores.minimo}-${doc.jugadores.maximo} jug.`
          : doc.jugadores_texto || "General";
        const titulo = doc.formato ? `${doc.juego} (${doc.formato})` : doc.juego || doc._id;
        const pushField = Array.isArray(doc.reglas_especiales) ? "reglas_especiales" : "reglas_personalizadas";
        const bullets = extractRuleBullets(doc);

        return `
          <article class="rule-card ${isActive ? "" : "is-inactive"}">
            <div>
              <div style="display:flex; justify-content:space-between; gap:8px; align-items:center; margin-bottom:8px;">
                <span class="rule-card__type" style="margin-bottom:0;">${escapeHtml(doc.tipo_evento || doc.categoria || "Regla MongoDB")}</span>
                <span class="product-card__sku">${escapeHtml(doc._id)}</span>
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
                + $push regla
              </button>
              <button type="button" class="btn btn--outline btn--xs" data-mongo-toggle="${escapeHtml(doc._id)}" data-active="${isActive}">
                ${isActive ? "Desactivar ($set)" : "Activar ($set)"}
              </button>
              <button type="button" class="btn btn--outline btn--xs" data-mongo-delete="${escapeHtml(doc._id)}">
                Eliminar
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
                <li>📍 ${escapeHtml(b.direccion)}, ${escapeHtml(b.comuna)}</li>
                <li>🕒 ${escapeHtml(b.horario)}</li>
                <li>📞 ${escapeHtml(b.telefono)}</li>
                <li>✉️ ${escapeHtml(b.email)}</li>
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
                ${isSelected ? "✓ Sucursal seleccionada" : "Ver stock de esta sucursal"}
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
          <p>Agrega juegos o accesorios del catálogo para registrar una venta SQL con descuento de stock.</p>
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

  function switchBranch(newBranchId) {
    state.branchId = Number(newBranchId);
    el.branchSelect.value = String(state.branchId);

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
    renderCatalog();
  });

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
    state.category = btn.dataset.cat;
    el.categoryPills.querySelectorAll(".pill").forEach((p) => p.classList.remove("is-active"));
    btn.classList.add("is-active");
    renderCatalog();
  });

  el.productsGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add-id]");
    if (!btn) return;
    addToCart(Number(btn.dataset.addId));
  });

  el.eventFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-event-cat]");
    if (!btn) return;
    state.eventCategory = btn.dataset.eventCat;
    el.eventFilters.querySelectorAll(".pill").forEach((p) => p.classList.remove("is-active"));
    btn.classList.add("is-active");
    renderEvents();
  });

  el.eventsGrid.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-event-id]");
    if (!btn) return;
    const evId = Number(btn.dataset.eventId);
    const ev = state.eventos.find((item) => item.id === evId);
    if (!ev) return;

    const existingInsc = state.enrolledMap[String(evId)];
    try {
      if (existingInsc) {
        if (state.apiOnline && typeof existingInsc === "number") {
          await apiRequest(`/api/sql/inscripciones/${existingInsc}`, { method: "DELETE" });
        }
        delete state.enrolledMap[String(evId)];
        ev.inscritos = Math.max(0, ev.inscritos - 1);
        saveEnrolledMap();
        renderEvents();
        showToast(`Inscripción cancelada en ${ev.nombre}`);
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
        <span class="eyebrow eyebrow--dark">Cupo confirmado en SQL</span>
        <h3 id="modal-title" style="margin: 0 0 8px; font-family: var(--font-display);">¡Nos vemos en ${escapeHtml(ev.nombre)}!</h3>
        <p style="margin: 0 0 14px; color: var(--muted);">Tu inscripción quedó registrada en la tabla INSCRIPCION.</p>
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

    const payload = {
      juego: el.mongoNewGame.value.trim(),
      tipo_evento: el.mongoNewEvent.value.trim() || "Torneo en Tienda",
      jugadores: {
        minimo: Number(el.mongoNewMin.value) || 2,
        maximo: Number(el.mongoNewMax.value) || 4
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
        state.reglasMongo.unshift(payload);
        renderRules();
      }
      el.mongoCreateForm.reset();
      el.mongoCreateForm.hidden = true;
      showToast("Regla insertada en MongoDB (insertOne).");
    } catch (err) {
      showToast(err.message);
    }
  });

  el.mongoDeleteInactiveBtn.addEventListener("click", async () => {
    try {
      if (state.apiOnline) {
        const res = await apiRequest("/api/mongo/reglas/inactivas", { method: "DELETE" });
        await refreshMongoRules();
        showToast(`MongoDB deleteMany: ${res.eliminados} regla(s) inactiva(s) eliminada(s).`);
      } else {
        const before = state.reglasMongo.length;
        state.reglasMongo = state.reglasMongo.filter((d) => d.activo !== false);
        renderRules();
        showToast(`${before - state.reglasMongo.length} inactivas eliminadas.`);
      }
    } catch (err) {
      showToast(err.message);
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
        const nueva = window.prompt(`Nueva regla para agregar ($push a ${field}) en '${id}':`);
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
        showToast("Regla agregada con $push en MongoDB.");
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
        showToast(`Estado actualizado con $set (activo: ${!currentActive}).`);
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
        showToast(`Regla '${id}' eliminada (deleteOne).`);
      }
    } catch (err) {
      showToast(err.message);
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
      renderReviews();
      showToast("¡Gracias! Tu reseña se guardó en SQL.");
    } catch (err) {
      showToast(err.message);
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
    if (state.cart.length === 0) return;

    const branch = getActiveBranch();
    const metodoPagoId = Number(el.paymentMethodSelect.value) || 5;
    const metodoPagoLabel =
      el.paymentMethodSelect.options[el.paymentMethodSelect.selectedIndex]?.textContent || "Webpay";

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
        <span class="eyebrow eyebrow--dark">Venta SQL confirmada (trigger de stock)</span>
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
    }
  });

  el.modalCloseBtn.addEventListener("click", closeModal);
  el.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === el.modalBackdrop || e.target.id === "modal-ok-btn") {
      closeModal();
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
