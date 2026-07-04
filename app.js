const STORAGE_KEY = "mealPicker.selectedDishIds";

const DIFFICULTY_LABELS = {
  easy: "Легко",
  medium: "Средне",
  hard: "Сложно",
};

let dishes = [];
let selectedIds = loadSelection();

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

function toggleDish(id, isSelected) {
  if (isSelected) {
    selectedIds.add(id);
  } else {
    selectedIds.delete(id);
  }
  saveSelection();
  renderDishDetails(id);
  renderShoppingList();
}

function renderDishCard(dish) {
  const card = document.createElement("article");
  card.className = "dish-card";
  card.dataset.dishId = dish.id;

  const isChecked = selectedIds.has(dish.id);

  card.innerHTML = `
    <div class="dish-card-header">
      <input type="checkbox" id="check-${dish.id}" ${isChecked ? "checked" : ""}>
      <label for="check-${dish.id}">
        <h3 class="dish-name">${dish.name}</h3>
        <div class="dish-meta">
          <span>⏱ ${dish.prepTime} мин</span>
          <span>🍽 ${dish.servings} порц.</span>
          <span class="difficulty-${dish.difficulty}">${DIFFICULTY_LABELS[dish.difficulty] || dish.difficulty}</span>
        </div>
        <div class="dish-tags">
          ${dish.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}
        </div>
      </label>
    </div>
    <div class="dish-details ${isChecked ? "" : "hidden"}" id="details-${dish.id}"></div>
  `;

  const checkbox = card.querySelector("input[type=checkbox]");
  checkbox.addEventListener("change", (e) => toggleDish(dish.id, e.target.checked));

  return card;
}

function renderDishDetails(id) {
  const dish = dishes.find((d) => d.id === id);
  const container = document.getElementById(`details-${id}`);
  if (!dish || !container) return;

  const isSelected = selectedIds.has(id);
  container.classList.toggle("hidden", !isSelected);

  if (!isSelected) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <h3>Ингредиенты</h3>
    <ul>
      ${dish.ingredients
        .map((ing) => `<li>${ing.name} — ${ing.unit === "по вкусу" ? "по вкусу" : `${ing.amount} ${ing.unit}`}</li>`)
        .join("")}
    </ul>
    <h3>Рецепт</h3>
    <ol>
      ${dish.steps.map((step) => `<li>${step}</li>`).join("")}
    </ol>
  `;
}

function renderDishList() {
  const list = document.getElementById("dish-list");
  list.innerHTML = "";
  dishes.forEach((dish) => {
    list.appendChild(renderDishCard(dish));
    renderDishDetails(dish.id);
  });
}

// Агрегация: одинаковые ингредиенты (по имени и единице измерения) из разных
// блюд складываются. Позиции "по вкусу" не суммируются по количеству —
// выводятся отдельным списком без чисел.
function buildShoppingList() {
  const selectedDishes = dishes.filter((d) => selectedIds.has(d.id));
  const measured = new Map();
  const toTaste = new Map();

  selectedDishes.forEach((dish) => {
    dish.ingredients.forEach((ing) => {
      if (ing.unit === "по вкусу") {
        toTaste.set(ing.name, true);
        return;
      }
      const key = `${ing.name}|${ing.unit}`;
      measured.set(key, (measured.get(key) || 0) + ing.amount);
    });
  });

  return {
    measured: [...measured.entries()]
      .map(([key, amount]) => {
        const [name, unit] = key.split("|");
        return { name, unit, amount };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "ru")),
    toTaste: [...toTaste.keys()].sort((a, b) => a.localeCompare(b, "ru")),
  };
}

function renderShoppingList() {
  const { measured, toTaste } = buildShoppingList();
  const emptyHint = document.getElementById("shopping-empty");
  const itemsEl = document.getElementById("shopping-items");
  const toTasteEl = document.getElementById("shopping-to-taste");

  const hasAnything = measured.length > 0 || toTaste.length > 0;
  emptyHint.classList.toggle("hidden", hasAnything);

  itemsEl.innerHTML = measured
    .map((item) => `<li><span>${item.name}</span><span>${item.amount} ${item.unit}</span></li>`)
    .join("");

  toTasteEl.innerHTML = toTaste.map((name) => `<li>${name} — по вкусу</li>`).join("");
}

async function init() {
  const response = await fetch("dishes.json");
  dishes = await response.json();
  renderDishList();
  renderShoppingList();
}

init();
