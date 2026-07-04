const STORAGE_KEY = "mealPicker.selectedDishIds";
const HAVE_STORAGE_KEY = "mealPicker.haveAmounts";
const TOTASTE_STORAGE_KEY = "mealPicker.toTasteDone";
const SERVINGS_STORAGE_KEY = "mealPicker.servingsOverrides";

const MAX_SERVINGS = 20;

const DIFFICULTY_LABELS = {
  easy: "Легко",
  medium: "Средне",
  hard: "Сложно",
};

const CATEGORY_LABELS = {
  all: "Все",
  breakfast: "Завтраки",
  soup: "Супы",
  main: "Основные блюда",
  side: "Гарниры",
  salad: "Салаты",
  snack: "Закуски",
  dessert: "Десерты",
};

const CHECK_ICON = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 8.5L6.2 11.5L13 4.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const CHEVRON_ICON = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

let dishes = [];
let selectedIds = loadSelection();
let currentCategory = "all";
let haveAmounts = loadHaveAmounts(); // key `${ingredientId}|${unit}` -> количество, которое уже есть дома
let toTasteDone = loadToTasteDone(); // id ингредиентов "по вкусу", отмеченных как готовые
let servingsOverrides = loadServingsOverrides(); // dishId -> порций для пересчёта продуктов
let expandedId = null; // id блюда, чей рецепт сейчас развёрнут поверх сетки (одновременно только один)

function loadSelection() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSelection() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...selectedIds]));
}

function loadHaveAmounts() {
  try {
    const raw = localStorage.getItem(HAVE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Map(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Map();
  }
}

function saveHaveAmounts() {
  localStorage.setItem(HAVE_STORAGE_KEY, JSON.stringify([...haveAmounts.entries()]));
}

function loadToTasteDone() {
  try {
    const raw = localStorage.getItem(TOTASTE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveToTasteDone() {
  localStorage.setItem(TOTASTE_STORAGE_KEY, JSON.stringify([...toTasteDone]));
}

function loadServingsOverrides() {
  try {
    const raw = localStorage.getItem(SERVINGS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Map(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Map();
  }
}

function saveServingsOverrides() {
  localStorage.setItem(SERVINGS_STORAGE_KEY, JSON.stringify([...servingsOverrides.entries()]));
}

function getEffectiveServings(dish) {
  return servingsOverrides.get(dish.id) || dish.servings;
}

// Масштабирование продуктов под изменённое число порций. Позиции "по вкусу"
// (соль, перец и т.п.) намеренно НЕ масштабируются — их количество не растёт
// линейно с числом порций, поэтому в модели данных у них нет числа вообще.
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
  saveServingsOverrides();
  renderExpandedOverlay();
  renderShoppingList();
}

function toggleDish(id) {
  if (selectedIds.has(id)) {
    selectedIds.delete(id);
  } else {
    selectedIds.add(id);
  }
  saveSelection();
  renderCategoryBar();
  renderDishList();
  renderShoppingList();
}

function resetSelection() {
  selectedIds.clear();
  saveSelection();
  expandedId = null;
  renderCategoryBar();
  renderDishList();
  renderShoppingList();
}

function resetShoppingAdjustments() {
  haveAmounts.clear();
  saveHaveAmounts();
  toTasteDone.clear();
  saveToTasteDone();
  renderShoppingList();
}

function toggleExpand(id, e) {
  e.stopPropagation();
  expandedId = expandedId === id ? null : id;
  renderDishList();
}

function getSelectedCountForCategory(slug) {
  if (slug === "all") return selectedIds.size;
  return dishes.filter((d) => d.category === slug && selectedIds.has(d.id)).length;
}

function renderCategoryBar() {
  const bar = document.getElementById("category-bar");
  bar.innerHTML = Object.entries(CATEGORY_LABELS)
    .map(([slug, label]) => {
      const count = getSelectedCountForCategory(slug);
      return `<button type="button" class="category-chip ${slug === currentCategory ? "active" : ""}" data-category="${slug}">
        <span>${label}</span>
        ${count > 0 ? `<span class="chip-badge">${count}</span>` : ""}
      </button>`;
    })
    .join("");

  bar.querySelectorAll(".category-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentCategory = btn.dataset.category;
      renderCategoryBar();
      renderDishList();
    });
  });
}

function getFilteredDishes() {
  if (currentCategory === "all") return dishes;
  return dishes.filter((d) => d.category === currentCategory);
}

function dishImageHTML(dish) {
  return `
    <div class="dish-image">
      <img src="${dish.image}" alt="${dish.name}" loading="lazy"
        onerror="this.parentElement.classList.add('no-image'); this.remove();">
    </div>`;
}

function dishServingsControlHTML(dish) {
  const effective = getEffectiveServings(dish);
  return `
    <div class="servings-control">
      <span class="servings-label">Порций для расчёта продуктов</span>
      <div class="servings-stepper">
        <button type="button" class="servings-btn" data-servings-action="dec" aria-label="Меньше порций">−</button>
        <span class="servings-value">${effective}</span>
        <button type="button" class="servings-btn" data-servings-action="inc" aria-label="Больше порций">+</button>
      </div>
    </div>`;
}

// Двухколоночная раскладка (продукты | рецепт) — так рецепт занимает меньше
// высоты и обычно помещается на экране без внутренней прокрутки. Количество
// продуктов пересчитывается под выбранное число порций (scaleIngredientAmount).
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

// mode: "normal" (обычная карточка в сетке) | "placeholder" (невидимая, только держит место в сетке,
// пока настоящая карточка развёрнута поверх) | "expanded" (увеличенная карточка с рецептом)
function renderDishCard(dish, mode = "normal") {
  const card = document.createElement("article");
  const isSelected = selectedIds.has(dish.id);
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
    ${dishImageHTML(dish)}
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

function renderDishList() {
  const list = document.getElementById("dish-list");
  list.innerHTML = "";

  const filtered = getFilteredDishes();
  if (!filtered.some((d) => d.id === expandedId)) {
    expandedId = null;
  }

  filtered.forEach((dish) => {
    list.appendChild(renderDishCard(dish, dish.id === expandedId ? "placeholder" : "normal"));
  });

  renderExpandedOverlay();
}

// Развёрнутая карточка позиционируется fixed относительно окна (не документа),
// растёт и в ширину, и в высоту от места клика, но всегда прижимается внутрь
// видимой области экрана — прокручивать страницу, чтобы её увидеть, не нужно.
// Плейсхолдер в сетке остаётся на месте карточки, поэтому соседние карточки
// не сдвигаются.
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
    renderDishList();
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

  // Меряем реальную высоту содержимого и прижимаем карточку внутрь экрана —
  // предпочитаем позицию рядом с местом клика, но не даём вылезти за края.
  const naturalHeight = expandedCard.scrollHeight;
  const finalHeight = Math.min(naturalHeight, maxHeight);
  const top = Math.min(Math.max(rect.top, margin), viewportH - finalHeight - margin);
  expandedCard.style.top = `${Math.max(top, margin)}px`;
  expandedCard.style.visibility = "visible";
}

// Агрегация: одинаковые ингредиенты (по ingredient.id и unit) из разных
// блюд складываются, с учётом порций каждого блюда (scaleIngredientAmount).
// Позиции "по вкусу" не суммируются по количеству — выводятся отдельным
// списком без чисел.
function buildShoppingList() {
  const selectedDishes = dishes.filter((d) => selectedIds.has(d.id));
  const measured = new Map();
  const toTaste = new Map();

  selectedDishes.forEach((dish) => {
    dish.ingredients.forEach((ing) => {
      if (ing.unit === "по вкусу") {
        toTaste.set(ing.id, ing.name);
        return;
      }
      const key = `${ing.id}|${ing.unit}`;
      const existing = measured.get(key);
      const amount = scaleIngredientAmount(ing, dish);
      measured.set(key, {
        id: ing.id,
        name: ing.name,
        unit: ing.unit,
        amount: (existing ? existing.amount : 0) + amount,
      });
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
  const selectedDishNames = dishes.filter((d) => selectedIds.has(d.id)).map((d) => d.name);
  const selectedCount = selectedIds.size;
  const uniqueCount = measured.length + toTaste.length;

  ["desktop", "mobile"].forEach((scope) => {
    const emptyHint = document.getElementById(`shopping-empty-${scope}`);
    const metaEl = document.getElementById(`shopping-meta-${scope}`);
    const namesEl = document.getElementById(`shopping-dish-names-${scope}`);
    const itemsEl = document.getElementById(`shopping-items-${scope}`);
    const toTasteEl = document.getElementById(`shopping-to-taste-${scope}`);

    emptyHint.classList.toggle("hidden", hasAnything);
    metaEl.textContent = hasAnything
      ? `Выбрано блюд: ${selectedCount} · уникальных позиций: ${uniqueCount}`
      : "";
    namesEl.innerHTML = hasAnything
      ? selectedDishNames.map((name) => `<span class="tag">${name}</span>`).join("")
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
        saveHaveAmounts();
        renderShoppingList();
      });

      const input = li.querySelector('[data-role="have-input"]');
      if (input) {
        input.addEventListener("click", (e) => e.stopPropagation());
        input.addEventListener("input", () => {
          const value = Math.max(0, Number(input.value) || 0);
          haveAmounts.set(key, value);
          saveHaveAmounts();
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
        saveToTasteDone();
        renderShoppingList();
      });
    });
  });

  document.getElementById("mobile-bar-text").textContent = `Выбрано: ${selectedCount} блюд`;
}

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

async function init() {
  const response = await fetch("dishes.json");
  dishes = await response.json();
  renderCategoryBar();
  renderDishList();
  renderShoppingList();
  setupMobileOverlay();
  setupResizeReposition();
  setupResetButtons();
}

init();
