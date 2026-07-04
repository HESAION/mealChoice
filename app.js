const DISH_STORAGE_KEY = "mealPicker.selectedDishIds";
const COMBO_STORAGE_KEY = "mealPicker.selectedCombinationIds";
const HAVE_STORAGE_KEY = "mealPicker.haveAmounts";
const TOTASTE_STORAGE_KEY = "mealPicker.toTasteDone";
const SERVINGS_STORAGE_KEY = "mealPicker.servingsOverrides";

const MAX_SERVINGS = 20;
const PAGE_SIZE = 24; // карточек за одну порцию рендера
const EAGER_IMAGE_COUNT = 6; // первые картинки грузим сразу (они в первом экране)

const DIFFICULTY_LABELS = {
  easy: "Легко",
  medium: "Средне",
  hard: "Сложно",
};

const DISH_CATEGORY_LABELS = {
  all: "Все",
  breakfast: "Завтраки",
  soup: "Супы",
  main: "Основные блюда",
  side: "Гарниры",
  salad: "Салаты",
  snack: "Закуски",
  dessert: "Десерты",
};

const COMBO_CATEGORY_LABELS = {
  all: "Все",
  coffee: "К кофе",
  tea: "К чаю",
  kefir: "С кефиром",
  yogurt: "С йогуртом",
  cottage: "С творогом",
  bread: "С хлебом",
  fruit: "Фрукты и дополнения",
  snack: "Быстрые перекусы",
};

const CHECK_ICON = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 8.5L6.2 11.5L13 4.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const CHEVRON_ICON = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

let dishes = [];
let combinations = [];
let activeSection = "dishes"; // "dishes" | "combos"
let currentDishCategory = "all";
let currentComboCategory = "all";
let visibleCount = PAGE_SIZE; // сколько карточек активного раздела сейчас отрисовано
let selectedDishIds = loadIdSet(DISH_STORAGE_KEY);
let selectedComboIds = loadIdSet(COMBO_STORAGE_KEY);
let haveAmounts = loadMap(HAVE_STORAGE_KEY); // `${productId}|${unit}` -> сколько уже есть дома
let toTasteDone = loadIdSet(TOTASTE_STORAGE_KEY); // отмеченные позиции "по вкусу"
let servingsOverrides = loadMap(SERVINGS_STORAGE_KEY); // dishId -> порций для пересчёта
let expandedId = null; // блюдо, чей рецепт развёрнут поверх сетки (только в разделе блюд)

/* ---------- localStorage helpers ---------- */

function loadIdSet(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveIdSet(key, set) {
  localStorage.setItem(key, JSON.stringify([...set]));
}

function loadMap(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return new Map(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Map();
  }
}

function saveMap(key, map) {
  localStorage.setItem(key, JSON.stringify([...map.entries()]));
}

/* ---------- Servings scaling ---------- */

function getEffectiveServings(dish) {
  return servingsOverrides.get(dish.id) || dish.servings;
}

// Масштабирование продуктов под изменённое число порций. Позиции "по вкусу"
// (соль, перец и т.п.) намеренно НЕ масштабируются — их количество не растёт
// линейно с числом порций.
function scaleIngredientAmount(ing, dish) {
  if (ing.unit === "по вкусу") return ing.amount;
  const ratio = getEffectiveServings(dish) / dish.servings;
  const scaled = ing.amount * ratio;
  if (ing.unit === "шт") return Math.max(1, Math.round(scaled));
  return Math.round(scaled);
}

function adjustServings(dish, delta) {
  const next = Math.min(MAX_SERVINGS, Math.max(1, getEffectiveServings(dish) + delta));
  if (next === getEffectiveServings(dish)) return;
  servingsOverrides.set(dish.id, next);
  saveMap(SERVINGS_STORAGE_KEY, servingsOverrides);
  renderExpandedOverlay();
  renderShoppingList();
}

/* ---------- Selection ---------- */

// Точечно обновляет класс выбора у всех отрисованных копий карточки
// (обычная в сетке, плейсхолдер, развёрнутая) — без пересоздания каталога,
// чтобы не перезагружать картинки и не терять позицию прокрутки.
function updateCardSelectionUI(attr, id, isSelected) {
  document.querySelectorAll(`.dish-card[${attr}="${CSS.escape(id)}"]`).forEach((card) => {
    card.classList.toggle("selected", isSelected);
    if (card.getAttribute("role") === "checkbox") {
      card.setAttribute("aria-checked", String(isSelected));
    }
  });
}

function toggleDish(id) {
  const willSelect = !selectedDishIds.has(id);
  if (willSelect) {
    selectedDishIds.add(id);
  } else {
    selectedDishIds.delete(id);
  }
  saveIdSet(DISH_STORAGE_KEY, selectedDishIds);
  updateCardSelectionUI("data-dish-id", id, willSelect);
  renderSectionTabs();
  renderCategoryBar();
  renderShoppingList();
}

function toggleCombination(id) {
  const willSelect = !selectedComboIds.has(id);
  if (willSelect) {
    selectedComboIds.add(id);
  } else {
    selectedComboIds.delete(id);
  }
  saveIdSet(COMBO_STORAGE_KEY, selectedComboIds);
  updateCardSelectionUI("data-combo-id", id, willSelect);
  renderSectionTabs();
  renderCategoryBar();
  renderShoppingList();
}

function resetSelection() {
  selectedDishIds.clear();
  selectedComboIds.clear();
  saveIdSet(DISH_STORAGE_KEY, selectedDishIds);
  saveIdSet(COMBO_STORAGE_KEY, selectedComboIds);
  expandedId = null;
  renderSectionTabs();
  renderCategoryBar();
  renderCatalog();
  renderShoppingList();
}

function resetShoppingAdjustments() {
  haveAmounts.clear();
  saveMap(HAVE_STORAGE_KEY, haveAmounts);
  toTasteDone.clear();
  saveIdSet(TOTASTE_STORAGE_KEY, toTasteDone);
  renderShoppingList();
}

function toggleExpand(id, e) {
  e.stopPropagation();
  expandedId = expandedId === id ? null : id;
  renderCatalog();
}

/* ---------- Section tabs & categories ---------- */

function renderSectionTabs() {
  const tabs = document.getElementById("section-tabs");
  const sections = [
    ["dishes", "Блюда", selectedDishIds.size],
    ["combos", "Сочетания", selectedComboIds.size],
  ];
  tabs.innerHTML = sections
    .map(
      ([key, label, count]) => `
      <button type="button" class="section-tab ${key === activeSection ? "active" : ""}" data-section="${key}">
        <span>${label}</span>
        ${count > 0 ? `<span class="chip-badge">${count}</span>` : ""}
      </button>`
    )
    .join("");

  tabs.querySelectorAll(".section-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.section === activeSection) return;
      activeSection = btn.dataset.section;
      visibleCount = PAGE_SIZE;
      expandedId = null;
      renderSectionTabs();
      renderCategoryBar();
      renderCatalog();
    });
  });
}

function getCategoryLabels() {
  return activeSection === "dishes" ? DISH_CATEGORY_LABELS : COMBO_CATEGORY_LABELS;
}

function getCurrentCategory() {
  return activeSection === "dishes" ? currentDishCategory : currentComboCategory;
}

function setCurrentCategory(slug) {
  if (activeSection === "dishes") {
    currentDishCategory = slug;
  } else {
    currentComboCategory = slug;
  }
}

function getSelectedCountForCategory(slug) {
  if (activeSection === "dishes") {
    if (slug === "all") return selectedDishIds.size;
    return dishes.filter((d) => d.category === slug && selectedDishIds.has(d.id)).length;
  }
  if (slug === "all") return selectedComboIds.size;
  return combinations.filter((c) => c.category === slug && selectedComboIds.has(c.id)).length;
}

function renderCategoryBar() {
  const bar = document.getElementById("category-bar");
  const current = getCurrentCategory();
  bar.innerHTML = Object.entries(getCategoryLabels())
    .map(([slug, label]) => {
      const count = getSelectedCountForCategory(slug);
      return `<button type="button" class="category-chip ${slug === current ? "active" : ""}" data-category="${slug}">
        <span>${label}</span>
        ${count > 0 ? `<span class="chip-badge">${count}</span>` : ""}
      </button>`;
    })
    .join("");

  bar.querySelectorAll(".category-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      setCurrentCategory(btn.dataset.category);
      visibleCount = PAGE_SIZE; // сброс пагинации при смене категории
      renderCategoryBar();
      renderCatalog();
    });
  });
}

/* ---------- Catalog rendering ---------- */

function getFilteredItems() {
  if (activeSection === "dishes") {
    return currentDishCategory === "all" ? dishes : dishes.filter((d) => d.category === currentDishCategory);
  }
  return currentComboCategory === "all"
    ? combinations
    : combinations.filter((c) => c.category === currentComboCategory);
}

// index — позиция карточки в сетке: первые EAGER_IMAGE_COUNT грузятся сразу
// (они в первом экране), остальные лениво; самая первая — с высоким приоритетом.
function cardImageHTML(item, index) {
  const lazy = index >= EAGER_IMAGE_COUNT ? 'loading="lazy"' : "";
  const priority = index === 0 ? 'fetchpriority="high"' : "";
  return `
    <div class="dish-image">
      <img src="${item.image}" alt="${item.name}" width="800" height="600" ${lazy} ${priority}
        onerror="this.parentElement.classList.add('no-image'); this.remove();">
    </div>`;
}

function productCountLabel(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} продукт`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} продукта`;
  return `${n} продуктов`;
}

function dishServingsControlHTML(dish) {
  return `
    <div class="servings-control">
      <span class="servings-label">Порций для расчёта продуктов</span>
      <div class="servings-stepper">
        <button type="button" class="servings-btn" data-servings-action="dec" aria-label="Меньше порций">−</button>
        <span class="servings-value">${getEffectiveServings(dish)}</span>
        <button type="button" class="servings-btn" data-servings-action="inc" aria-label="Больше порций">+</button>
      </div>
    </div>`;
}

// Двухколоночная раскладка (продукты | рецепт) — так рецепт занимает меньше
// высоты и обычно помещается на экране без внутренней прокрутки.
function dishRecipeHTML(dish) {
  return `
    <div class="dish-recipe">
      <div class="dish-recipe-col">
        <h4>Продукты</h4>
        <ul>
          ${dish.ingredients
            .map(
              (ing) =>
                `<li>${ing.name} — ${ing.unit === "по вкусу" ? "по вкусу" : `${scaleIngredientAmount(ing, dish)} ${ing.unit}`}</li>`
            )
            .join("")}
        </ul>
      </div>
      <div class="dish-recipe-col">
        <h4>Рецепт</h4>
        <ol>
          ${dish.steps.map((step) => `<li>${step}</li>`).join("")}
        </ol>
      </div>
    </div>`;
}

// mode: "normal" | "placeholder" (невидимая, держит место в сетке под развёрнутой)
// | "expanded" (увеличенная карточка с рецептом поверх сетки)
function renderDishCard(dish, mode = "normal", index = -1) {
  const card = document.createElement("article");
  const isSelected = selectedDishIds.has(dish.id);
  const isExpanded = mode === "expanded";
  const isPlaceholder = mode === "placeholder";

  card.className = ["dish-card", isSelected ? "selected" : "", isPlaceholder ? "dish-card-placeholder" : "", isExpanded ? "dish-card-expanded" : ""]
    .filter(Boolean)
    .join(" ");
  card.dataset.dishId = dish.id;

  if (!isExpanded) {
    card.tabIndex = 0;
    card.setAttribute("role", "checkbox");
    card.setAttribute("aria-checked", String(isSelected));
  }

  card.innerHTML = `
    ${cardImageHTML(dish, index)}
    <div class="dish-card-body">
      <div class="dish-check">${CHECK_ICON}</div>
      <h3 class="dish-name">${dish.name}</h3>
      <div class="dish-meta">
        <span class="badge badge-time">${dish.prepTime} мин</span>
        <span class="badge badge-difficulty">${DIFFICULTY_LABELS[dish.difficulty] || dish.difficulty}</span>
        <span class="badge badge-servings">${dish.servings} порц.</span>
      </div>
      <div class="dish-tags">
        ${dish.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}
      </div>
      <button type="button" class="dish-expand-toggle ${isExpanded ? "expanded" : ""}" aria-expanded="${isExpanded}">
        <span>${isExpanded ? "Свернуть" : "Продукты и рецепт"}</span>
        ${CHEVRON_ICON}
      </button>
      ${isExpanded ? dishServingsControlHTML(dish) : ""}
      ${isExpanded ? dishRecipeHTML(dish) : ""}
    </div>
  `;

  if (isPlaceholder) return card;

  card.querySelector(".dish-expand-toggle").addEventListener("click", (e) => toggleExpand(dish.id, e));

  if (isExpanded) {
    card.querySelector(".dish-check").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDish(dish.id);
    });
    card.querySelector('[data-servings-action="dec"]').addEventListener("click", (e) => {
      e.stopPropagation();
      adjustServings(dish, -1);
    });
    card.querySelector('[data-servings-action="inc"]').addEventListener("click", (e) => {
      e.stopPropagation();
      adjustServings(dish, 1);
    });
  } else {
    card.addEventListener("click", () => toggleDish(dish.id));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleDish(dish.id);
      }
    });
  }

  return card;
}

function renderComboCard(combo, index) {
  const card = document.createElement("article");
  const isSelected = selectedComboIds.has(combo.id);

  card.className = `dish-card combo-card ${isSelected ? "selected" : ""}`;
  card.dataset.comboId = combo.id;
  card.tabIndex = 0;
  card.setAttribute("role", "checkbox");
  card.setAttribute("aria-checked", String(isSelected));

  const timeBadge = combo.prepTime > 0 ? `${combo.prepTime} мин` : "Без готовки";

  card.innerHTML = `
    ${cardImageHTML(combo, index)}
    <div class="dish-card-body">
      <div class="dish-check">${CHECK_ICON}</div>
      <h3 class="dish-name">${combo.name}</h3>
      <div class="dish-meta">
        <span class="badge badge-time">${timeBadge}</span>
        <span class="badge badge-servings">${productCountLabel(combo.items.length)}</span>
      </div>
      <div class="dish-tags">
        ${combo.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}
      </div>
      <ul class="combo-items">
        ${combo.items
          .map((it) => `<li><span>${it.name}</span><span class="combo-amount">${it.amount} ${it.unit}</span></li>`)
          .join("")}
      </ul>
      ${combo.note ? `<p class="combo-note">${combo.note}</p>` : ""}
    </div>
  `;

  card.addEventListener("click", () => toggleCombination(combo.id));
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleCombination(combo.id);
    }
  });

  return card;
}

// Каталог рендерится порциями по PAGE_SIZE — при первом открытии браузер не
// создаёт сотню карточек и не начинает грузить все картинки сразу.
function renderCatalog() {
  const list = document.getElementById("dish-list");
  list.innerHTML = "";

  const filtered = getFilteredItems();
  const slice = filtered.slice(0, visibleCount);

  if (activeSection === "dishes") {
    if (!slice.some((d) => d.id === expandedId)) {
      expandedId = null;
    }
    slice.forEach((dish, i) => {
      list.appendChild(renderDishCard(dish, dish.id === expandedId ? "placeholder" : "normal", i));
    });
    renderExpandedOverlay();
  } else {
    document.querySelectorAll(".expand-backdrop, .dish-card-expanded").forEach((el) => el.remove());
    slice.forEach((combo, i) => list.appendChild(renderComboCard(combo, i)));
  }

  const btn = document.getElementById("load-more-btn");
  const remaining = filtered.length - slice.length;
  btn.classList.toggle("hidden", remaining <= 0);
  if (remaining > 0) {
    btn.textContent = `Показать ещё (${remaining})`;
  }
}

/* ---------- Expanded dish overlay ---------- */

// Развёрнутая карточка позиционируется fixed относительно окна, растёт в обе
// стороны от места клика и всегда прижимается внутрь видимой области экрана.
// Плейсхолдер в сетке держит место — соседние карточки не сдвигаются.
function renderExpandedOverlay() {
  document.querySelectorAll(".expand-backdrop, .dish-card-expanded").forEach((el) => el.remove());

  if (!expandedId) return;
  const dish = dishes.find((d) => d.id === expandedId);
  const list = document.getElementById("dish-list");
  const placeholder = list.querySelector(`.dish-card-placeholder[data-dish-id="${expandedId}"]`);
  if (!dish || !placeholder) return;

  const rect = placeholder.getBoundingClientRect();
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const margin = viewportW < 480 ? 8 : 16;

  const backdrop = document.createElement("div");
  backdrop.className = "expand-backdrop";
  backdrop.addEventListener("click", () => {
    expandedId = null;
    renderCatalog();
  });
  document.body.appendChild(backdrop);

  const expandedCard = renderDishCard(dish, "expanded");
  expandedCard.style.visibility = "hidden";

  const preferredWidth = 680;
  const width = Math.min(preferredWidth, viewportW - margin * 2);
  const maxHeight = viewportH - margin * 2;
  expandedCard.style.width = `${width}px`;
  expandedCard.style.maxHeight = `${maxHeight}px`;
  if (width < 560) {
    expandedCard.querySelector(".dish-recipe")?.classList.add("stacked");
  }
  expandedCard.style.left = `${Math.min(Math.max(rect.left, margin), viewportW - width - margin)}px`;
  expandedCard.style.top = `${margin}px`;
  document.body.appendChild(expandedCard);

  // Меряем реальную высоту и прижимаем карточку внутрь экрана.
  const naturalHeight = expandedCard.scrollHeight;
  const finalHeight = Math.min(naturalHeight, maxHeight);
  const top = Math.min(Math.max(rect.top, margin), viewportH - finalHeight - margin);
  expandedCard.style.top = `${Math.max(top, margin)}px`;
  expandedCard.style.visibility = "visible";
}

/* ---------- Shopping list (единая агрегация блюд и сочетаний) ---------- */

// Приводит выбранные блюда (ingredients, с учётом порций) и выбранные
// сочетания (items) к единому формату продукта {id, name, amount, unit}.
function getSelectedProducts() {
  const products = [];
  dishes.forEach((dish) => {
    if (!selectedDishIds.has(dish.id)) return;
    dish.ingredients.forEach((ing) => {
      products.push({ id: ing.id, name: ing.name, unit: ing.unit, amount: scaleIngredientAmount(ing, dish) });
    });
  });
  combinations.forEach((combo) => {
    if (!selectedComboIds.has(combo.id)) return;
    combo.items.forEach((it) => {
      products.push({ id: it.id, name: it.name, unit: it.unit, amount: it.amount });
    });
  });
  return products;
}

// Агрегация: одинаковые продукты (по id и unit) из блюд и сочетаний
// складываются в одну строку. Позиции "по вкусу" не суммируются по количеству —
// выводятся отдельным списком без чисел.
function buildShoppingList() {
  const measured = new Map();
  const toTaste = new Map();

  getSelectedProducts().forEach((p) => {
    if (p.unit === "по вкусу") {
      toTaste.set(p.id, p.name);
      return;
    }
    const key = `${p.id}|${p.unit}`;
    const existing = measured.get(key);
    measured.set(key, {
      id: p.id,
      name: p.name,
      unit: p.unit,
      amount: (existing ? existing.amount : 0) + p.amount,
    });
  });

  return {
    measured: [...measured.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")),
    toTaste: [...toTaste.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "ru")),
  };
}

function renderShoppingList() {
  const { measured, toTaste } = buildShoppingList();
  const hasAnything = measured.length > 0 || toTaste.length > 0;
  const dishNames = dishes.filter((d) => selectedDishIds.has(d.id)).map((d) => d.name);
  const comboNames = combinations.filter((c) => selectedComboIds.has(c.id)).map((c) => c.name);
  const uniqueCount = measured.length + toTaste.length;

  ["desktop", "mobile"].forEach((scope) => {
    const emptyHint = document.getElementById(`shopping-empty-${scope}`);
    const metaEl = document.getElementById(`shopping-meta-${scope}`);
    const namesEl = document.getElementById(`shopping-dish-names-${scope}`);
    const itemsEl = document.getElementById(`shopping-items-${scope}`);
    const toTasteEl = document.getElementById(`shopping-to-taste-${scope}`);

    emptyHint.classList.toggle("hidden", hasAnything);
    metaEl.textContent = hasAnything
      ? `Блюд: ${dishNames.length} · сочетаний: ${comboNames.length} · позиций: ${uniqueCount}`
      : "";
    namesEl.innerHTML = hasAnything
      ? [...dishNames, ...comboNames].map((name) => `<span class="tag">${name}</span>`).join("")
      : "";

    itemsEl.innerHTML = measured
      .map((item) => {
        const key = `${item.id}|${item.unit}`;
        const have = haveAmounts.has(key) ? haveAmounts.get(key) : null;
        const remaining = have != null ? Math.max(item.amount - have, 0) : item.amount;
        const isDone = have != null && remaining <= 0;
        return `
        <li data-key="${key}" data-total="${item.amount}" data-unit="${item.unit}" class="${isDone ? "crossed" : ""}">
          <span class="item-check ${have != null ? "checked" : ""}" data-role="have-toggle" title="Уже есть дома"></span>
          <span class="item-name">${item.name}</span>
          ${
            have != null
              ? `<span class="item-have"><input type="number" class="item-have-input" min="0" step="any" value="${have}" data-role="have-input" aria-label="Уже есть дома, ${item.unit}"><span class="item-have-unit">${item.unit} есть</span></span>`
              : ""
          }
          <span class="item-amount">${remaining} ${item.unit}</span>
        </li>`;
      })
      .join("");

    toTasteEl.innerHTML = toTaste
      .map(
        (item) => `
        <li class="${toTasteDone.has(item.id) ? "crossed" : ""}" data-id="${item.id}">
          <span class="item-check ${toTasteDone.has(item.id) ? "checked" : ""}" data-role="totaste-toggle"></span>
          <span>${item.name} — по вкусу</span>
        </li>`
      )
      .join("");

    itemsEl.querySelectorAll("li").forEach((li) => {
      const key = li.dataset.key;
      const total = Number(li.dataset.total);

      li.querySelector('[data-role="have-toggle"]').addEventListener("click", () => {
        if (haveAmounts.has(key)) {
          haveAmounts.delete(key);
        } else {
          haveAmounts.set(key, total);
        }
        saveMap(HAVE_STORAGE_KEY, haveAmounts);
        renderShoppingList();
      });

      const input = li.querySelector('[data-role="have-input"]');
      if (input) {
        input.addEventListener("click", (e) => e.stopPropagation());
        input.addEventListener("input", () => {
          const value = Math.max(0, Number(input.value) || 0);
          haveAmounts.set(key, value);
          saveMap(HAVE_STORAGE_KEY, haveAmounts);
          const remaining = Math.max(total - value, 0);
          li.querySelector(".item-amount").textContent = `${remaining} ${li.dataset.unit}`;
          li.classList.toggle("crossed", remaining <= 0);
        });
      }
    });

    toTasteEl.querySelectorAll("li").forEach((li) => {
      li.querySelector('[data-role="totaste-toggle"]').addEventListener("click", () => {
        const id = li.dataset.id;
        if (toTasteDone.has(id)) {
          toTasteDone.delete(id);
        } else {
          toTasteDone.add(id);
        }
        saveIdSet(TOTASTE_STORAGE_KEY, toTasteDone);
        renderShoppingList();
      });
    });
  });

  document.getElementById("mobile-bar-text").textContent = `Выбрано: ${selectedDishIds.size + selectedComboIds.size}`;
}

/* ---------- Setup ---------- */

function setupMobileOverlay() {
  const overlay = document.getElementById("mobile-overlay");
  document.getElementById("mobile-bar-btn").addEventListener("click", () => {
    overlay.classList.add("open");
  });
  document.getElementById("mobile-overlay-close").addEventListener("click", () => {
    overlay.classList.remove("open");
  });
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("open");
  });
}

function setupResizeReposition() {
  window.addEventListener("resize", () => {
    if (expandedId) renderExpandedOverlay();
  });
}

function setupResetButtons() {
  document.getElementById("reset-selection-btn").addEventListener("click", resetSelection);
  document.getElementById("reset-shopping-desktop").addEventListener("click", resetShoppingAdjustments);
  document.getElementById("reset-shopping-mobile").addEventListener("click", resetShoppingAdjustments);
}

function setupLoadMore() {
  document.getElementById("load-more-btn").addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderCatalog();
  });
}

async function init() {
  // Оба JSON грузятся один раз при старте (это лёгкий текст). Картинки при этом
  // запрашиваются только для карточек активного раздела и видимой страницы.
  const [dishesRes, combosRes] = await Promise.all([fetch("dishes.json"), fetch("combinations.json")]);
  dishes = await dishesRes.json();
  combinations = await combosRes.json();
  renderSectionTabs();
  renderCategoryBar();
  renderCatalog();
  renderShoppingList();
  setupMobileOverlay();
  setupResizeReposition();
  setupResetButtons();
  setupLoadMore();
}

init();
