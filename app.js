const $ = (selector) => document.querySelector(selector);
const TASKS_KEY = "task-manager.tasks.v1";
const CATEGORIES_KEY = "task-manager.categories.v1";
const defaultCategories = ["Учёба", "Работа", "Личное", "Другое"];
let tasks = JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
const savedCategories = JSON.parse(localStorage.getItem(CATEGORIES_KEY) || "[]");
let categories = [...new Set([
  ...defaultCategories,
  ...(Array.isArray(savedCategories) ? savedCategories : [])
])];
let selectedCategory = "all";
let editingTaskId = null;
function save() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, symbol => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[symbol]);
}
function todayString() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}
function isOverdue(task) {
  return !task.completed && task.deadline && new Date(task.deadline).getTime() < Date.now();
}
function formatDeadline(value) {
  if (!value) return "Без дедлайна";
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
function renderCategoryOptions() {
  $("#taskCategory").innerHTML = categories.map(category =>
    `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`
  ).join("");
}
function renderCategories() {
  $("#categoryChips").innerHTML = `
    <button class="category-chip ${selectedCategory === "all" ? "active" : ""}" data-category="all">
      Все <span class="chip-count">${tasks.length}</span>
    </button>
    ${categories.map(category => {
      const count = tasks.filter(task => task.category === category).length;
      return `<button class="category-chip ${selectedCategory === category ? "active" : ""}"
        data-category="${escapeHTML(category)}">
        ${escapeHTML(category)} <span class="chip-count">${count}</span>
        ${defaultCategories.includes(category) ? "" : `<span class="remove-category" data-remove-category="${escapeHTML(category)}">×</span>`}
      </button>`;
    }).join("")}
  `;
}
function renderStats() {
  const today = todayString();
  const completed = tasks.filter(task => task.completed).length;
  const active = tasks.length - completed;
  const overdue = tasks.filter(isOverdue).length;
  $("#totalCount").textContent = tasks.length;
  $("#activeCount").textContent = active;
  $("#completedCount").textContent = completed;
  $("#overdueCount").textContent = overdue;
}
function getFilteredTasks() {
  const search = $("#searchInput").value.trim().toLowerCase();
  const filter = $("#taskFilter").value;
  return tasks.filter(task => {
    const matchesCategory = selectedCategory === "all" || task.category === selectedCategory;
    const matchesSearch = `${task.title} ${task.category}`.toLowerCase().includes(search);
    let matchesFilter = true;
    if (filter === "active") matchesFilter = !task.completed;
    if (filter === "completed") matchesFilter = task.completed;
    if (filter === "overdue") matchesFilter = isOverdue(task);
    return matchesCategory && matchesSearch && matchesFilter;
  }).sort((first, second) => {
    if (!first.deadline) return 1;
    if (!second.deadline) return -1;
    return first.deadline.localeCompare(second.deadline);
  });
}
function renderTasks() {
  const visibleTasks = getFilteredTasks();
  $("#taskList").innerHTML = visibleTasks.map(task => `
    <article class="task-item ${task.completed ? "done" : ""}">
      <input type="checkbox" data-complete="${task.id}" ${task.completed ? "checked" : ""}
        aria-label="Отметить задачу выполненной">
      <div class="task-content">
        <div class="task-title">${escapeHTML(task.title)}</div>
        <div class="task-meta">
          <span>${escapeHTML(task.category)}</span>
          <span class="${isOverdue(task) ? "overdue" : ""}">
            ${isOverdue(task) ? "Просрочено: " : "Дедлайн: "}${formatDeadline(task.deadline)}
          </span>
          ${task.repeat !== "none" ? `<span>↻ ${task.repeat === "daily" ? "Ежедневно" : "Еженедельно"}</span>` : ""}
        </div>
      </div>
      <div class="task-actions">
        <button type="button" data-edit="${task.id}" title="Изменить">✎</button>
        <button type="button" data-delete="${task.id}" title="Удалить">×</button>
      </div>
    </article>
  `).join("");
  $("#emptyMessage").classList.toggle("hidden", visibleTasks.length > 0);
}
function render() {
  renderCategoryOptions();
  renderCategories();
  renderStats();
  renderTasks();
}
function resetForm() {
  $("#taskForm").reset();
  editingTaskId = null;
  $("#taskForm button[type='submit']").textContent = "Добавить задачу";
}
$("#taskForm").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("#taskTitle").value.trim();
  if (!title) return;
  const taskData = {
    title,
    category: $("#taskCategory").value,
    deadline: $("#taskDeadline").value,
    repeat: $("#taskRepeat").value,
    completed: false
  };
  if (editingTaskId !== null) {
    const task = tasks.find(item => item.id === editingTaskId);
    if (task) Object.assign(task, taskData, { completed: task.completed });
  } else {
    tasks.unshift({
      id: Date.now(),
      ...taskData,
      createdAt: Date.now()
    });
  }
  save();
  resetForm();
  render();
});
$("#taskList").addEventListener("change", event => {
  const id = Number(event.target.dataset.complete);
  if (!id) return;
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  task.completed = event.target.checked;
  if (task.completed && task.repeat !== "none") {
    const nextDate = task.deadline ? new Date(task.deadline) : new Date();
    nextDate.setDate(nextDate.getDate() + (task.repeat === "daily" ? 1 : 7));
    const localDate = new Date(nextDate.getTime() - nextDate.getTimezoneOffset() * 60000)
      .toISOString().slice(0, 16);
    tasks.unshift({
      ...task,
      id: Date.now(),
      deadline: localDate,
      completed: false,
      createdAt: Date.now()
    });
  }
  save();
  render();
});
$("#taskList").addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) {
    const id = Number(editButton.dataset.edit);
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    editingTaskId = id;
    $("#taskTitle").value = task.title;
    $("#taskCategory").value = task.category;
    $("#taskDeadline").value = task.deadline || "";
    $("#taskRepeat").value = task.repeat || "none";
    $("#taskForm button[type='submit']").textContent = "Сохранить изменения";
    $("#taskTitle").focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (deleteButton) {
    const id = Number(deleteButton.dataset.delete);
    tasks = tasks.filter(task => task.id !== id);
    save();
    render();
  }
});
$("#categoryChips").addEventListener("click", event => {
  const remove = event.target.closest("[data-remove-category]");
  if (remove) {
    event.stopPropagation();
    const category = remove.dataset.removeCategory;
    if (!confirm(`Удалить категорию «${category}»? Задачи переместятся в «Другое».`)) return;
    tasks.forEach(task => {
      if (task.category === category) task.category = "Другое";
    });
    categories = categories.filter(item => item !== category);
    if (selectedCategory === category) selectedCategory = "all";
    save();
    render();
    return;
  }
  const chip = event.target.closest("[data-category]");
  if (!chip) return;
  selectedCategory = chip.dataset.category;
  renderCategories();
  renderTasks();
});
$("#addCategory").addEventListener("click", () => {
  const name = prompt("Введите название категории:");
  if (!name || !name.trim()) return;
  const category = name.trim();
  if (categories.some(item => item.toLowerCase() === category.toLowerCase())) {
    alert("Такая категория уже существует.");
    return;
  }
  categories.push(category);
  save();
  render();
});
$("#searchInput").addEventListener("input", renderTasks);
$("#taskFilter").addEventListener("change", renderTasks);
$("#themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  $("#themeToggle").textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
  localStorage.setItem("task-manager.dark", document.body.classList.contains("dark") ? "1" : "0");
});
if (localStorage.getItem("task-manager.dark") === "1") {
  document.body.classList.add("dark");
  $("#themeToggle").textContent = "☀️";
}
$("#currentDate").textContent = new Date().toLocaleDateString("ru-RU", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
});
const COUNTRY_API = "https://date.nager.at/api/v3/AvailableCountries";
const HOLIDAY_API = "https://date.nager.at/api/v3/PublicHolidays";
const fallbackCountries = [
  { countryCode: "KG", name: "Кыргызстан" },
  { countryCode: "UZ", name: "Узбекистан" },
  { countryCode: "KZ", name: "Казахстан" },
  { countryCode: "TJ", name: "Таджикистан" },
  { countryCode: "TR", name: "Турция" },
  { countryCode: "RU", name: "Россия" },
  { countryCode: "US", name: "США" },
  { countryCode: "GB", name: "Великобритания" },
  { countryCode: "DE", name: "Германия" },
  { countryCode: "FR", name: "Франция" },
  { countryCode: "JP", name: "Япония" },
  { countryCode: "CN", name: "Китай" }
];
const kyrgyzstanFixedHolidays = [
  ["01-01", "Новый год"],
  ["01-07", "Рождество Христово"],
  ["03-08", "Международный женский день"],
  ["03-21", "Нооруз"],
  ["05-01", "Праздник труда"],
  ["05-05", "День Конституции Кыргызской Республики"],
  ["05-09", "День Победы"],
  ["08-31", "День независимости Кыргызской Республики"]
];
let loadedHolidays = [];
let countryNames = new Map(fallbackCountries.map(country => [country.countryCode, country.name]));
function getKyrgyzstanFallback() {
  const currentYear = new Date().getFullYear();
  const today = todayString();
  return [0, 1].flatMap(offset => kyrgyzstanFixedHolidays.map(([monthDay, name]) => ({
    date: `${currentYear + offset}-${monthDay}`,
    localName: name,
    name,
    countryCode: "KG"
  })))
    .filter(holiday => holiday.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 7);
}
async function loadAvailableCountries() {
  const select = $("#countrySelect");
  const previousCountry = select.value || "KG";
  try {
    const response = await fetch(COUNTRY_API);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error("Пустой список стран");
    const merged = new Map(data.map(country => [country.countryCode, country]));
    fallbackCountries.forEach(country => {
      if (!merged.has(country.countryCode)) {
        merged.set(country.countryCode, country);
      }
    });
    const allCountries = [...merged.values()];
    countryNames = new Map(allCountries.map(country => [country.countryCode, country.name]));
    const sorted = allCountries.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    select.innerHTML = sorted.map(country =>
      `<option value="${escapeHTML(country.countryCode)}">${escapeHTML(country.name)}</option>`
    ).join("");
    select.value = countryNames.has(previousCountry) ? previousCountry : "KG";
    if (!select.value) select.selectedIndex = 0;
    $("#apiMessage").textContent = `Доступно вариантов стран: ${allCountries.length}. Выберите страну и загрузите праздники.`;
  } catch (error) {
    console.warn("Не удалось получить список стран API:", error);
    $("#apiMessage").textContent = "Не удалось обновить список стран. Доступен базовый список; попробуйте позже.";
  }
}
function formatHolidayDate(dateValue) {
  return new Date(`${dateValue}T00:00:00`).toLocaleDateString("ru-RU", {
    day: "numeric", month: "long", year: "numeric"
  });
}
function holidayTaskExists(holiday) {
  const key = `${holiday.countryCode || $("#countrySelect").value}|${holiday.date}|${holiday.localName || holiday.name}`;
  return tasks.some(task => task.holidayKey === key);
}
function displayHolidays(holidays) {
  loadedHolidays = holidays;
  const countryCode = $("#countrySelect").value;
  const countryName = countryNames.get(countryCode) || countryCode;
  $("#holidayList").innerHTML = holidays.map((holiday, index) => {
    const title = holiday.localName || holiday.name || "Праздник";
    const added = holidayTaskExists(holiday);
    return `<div class="holiday-row">
      <div class="holiday-info">
        <strong>${escapeHTML(title)}</strong>
        <span class="holiday-country">${escapeHTML(countryName)}</span>
      </div>
      <time>${escapeHTML(formatHolidayDate(holiday.date))}</time>
      <button class="holiday-add" type="button" data-add-holiday="${index}" ${added ? "disabled" : ""}>
        ${added ? "Добавлено ✓" : "+ Добавить в задачи"}
      </button>
    </div>`;
  }).join("");
}
async function getCountryHolidays(country, year) {
  const response = await fetch(`${HOLIDAY_API}/${year}/${country}`);
  if (!response.ok) throw new Error(`API вернул ошибку ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("API вернул данные в неизвестном формате");
  return data.map(holiday => ({
    date: holiday.date,
    localName: holiday.localName || holiday.name,
    name: holiday.name,
    countryCode: holiday.countryCode || country
  })).filter(holiday => holiday.date && (holiday.localName || holiday.name));
}
async function loadHolidays() {
  const country = $("#countrySelect").value;
  const button = $("#loadHolidays");
  const message = $("#apiMessage");
  const list = $("#holidayList");
  button.disabled = true;
  button.textContent = "Загрузка...";
  message.classList.remove("success");
  message.textContent = "Загружаем праздники...";
  list.innerHTML = "";
  try {
    const currentYear = new Date().getFullYear();
    const results = await Promise.allSettled([
      getCountryHolidays(country, currentYear),
      getCountryHolidays(country, currentYear + 1)
    ]);
    const successful = results.filter(result => result.status === "fulfilled").flatMap(result => result.value);
    if (successful.length === 0) throw new Error("Для этой страны API пока не вернул список праздников.");
    const upcoming = successful
      .filter(holiday => holiday.date >= todayString())
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter((holiday, index, array) => index === array.findIndex(item =>
        item.date === holiday.date && (item.localName || item.name) === (holiday.localName || holiday.name)
      ))
      .slice(0, 10);
    if (upcoming.length === 0) {
      message.textContent = "На ближайший период праздники не найдены.";
      return;
    }
    displayHolidays(upcoming);
    message.textContent = `Загружено праздников: ${upcoming.length}. Нажмите «Добавить в задачи», чтобы сохранить праздник в списке задач.`;
    message.classList.add("success");
  } catch (error) {
    console.error("Holiday API error:", error);
    if (country === "KG") {
      const fallback = getKyrgyzstanFallback();
      displayHolidays(fallback);
      message.textContent = "Основной API не вернул данные. Показан резервный список фиксированных праздников Кыргызстана.";
    } else {
      message.textContent = error.message || "Не удалось загрузить праздники. Попробуйте позже.";
    }
  } finally {
    button.disabled = false;
    button.textContent = "Загрузить";
  }
}
function addHolidayToTasks(holiday) {
  const countryCode = holiday.countryCode || $("#countrySelect").value;
  const countryName = countryNames.get(countryCode) || countryCode;
  const holidayName = holiday.localName || holiday.name || "Праздник";
  const holidayKey = `${countryCode}|${holiday.date}|${holidayName}`;
  if (tasks.some(task => task.holidayKey === holidayKey)) {
    alert("Этот праздник уже есть в твоих задачах.");
    return;
  }
  const holidayCategory = "Праздники";
  if (!categories.includes(holidayCategory)) categories.push(holidayCategory);
  tasks.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    title: `${holidayName} (${countryName})`,
    category: holidayCategory,
    deadline: `${holiday.date}T09:00`,
    repeat: "none",
    completed: false,
    createdAt: Date.now(),
    holidayKey
  });
  save();
  render();
  displayHolidays(loadedHolidays);
  alert("Праздник добавлен в список задач!");
}
$("#holidayList").addEventListener("click", event => {
  const button = event.target.closest("[data-add-holiday]");
  if (!button) return;
  const holiday = loadedHolidays[Number(button.dataset.addHoliday)];
  if (holiday) addHolidayToTasks(holiday);
});
$("#loadHolidays").addEventListener("click", loadHolidays);
render();
loadAvailableCountries();

