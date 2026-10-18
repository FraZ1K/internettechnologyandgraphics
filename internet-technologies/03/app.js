'use strict';

/* =========================================================
   Конфигурация
   ========================================================= */

const API_URL = 'https://jsonplaceholder.typicode.com/users';

/* =========================================================
   Состояние приложения
   ========================================================= */

const state = {
  users: [],        // данные, полученные из API
  isLoading: false, // идёт ли запрос
  error: null,      // текст ошибки или null
  filter: '',       // строка поиска
  hasLoaded: false  // была ли хотя бы одна успешная загрузка
};

/* =========================================================
   Ссылки на DOM-элементы
   ========================================================= */

const elements = {
  loadBtn: document.getElementById('load-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  filterInput: document.getElementById('filter-input'),
  status: document.getElementById('status'),
  users: document.getElementById('users'),
  stats: document.getElementById('stats')
};

/* =========================================================
   Сетевой слой
   ========================================================= */

async function fetchUsers() {
  const response = await fetch(API_URL);

  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`);
  }

  return response.json();
}

/* =========================================================
   Действия (изменяют состояние, затем вызывают render)
   ========================================================= */

async function loadUsers() {
  state.isLoading = true;
  state.error = null;
  render();

  try {
    const users = await fetchUsers();
    state.users = users;
    state.hasLoaded = true;
  } catch (error) {
    state.error = error.message;
    state.users = [];
    state.hasLoaded = false;
  } finally {
    state.isLoading = false;
    render();
  }
}

function setFilter(value) {
  state.filter = value.trim().toLowerCase();
  render();
}

/* =========================================================
   Производные данные (вычисляются из state)
   ========================================================= */

function getFilteredUsers(users, filter) {
  if (!filter) return users;

  return users.filter(user => {
    const name = user.name.toLowerCase();
    const username = user.username.toLowerCase();
    const email = user.email.toLowerCase();

    return (
      name.includes(filter) ||
      username.includes(filter) ||
      email.includes(filter)
    );
  });
}

function getStats(users, filteredUsers) {
  const cities = new Set(users.map(user => user.address.city));

  return {
    total: users.length,
    shown: filteredUsers.length,
    citiesCount: cities.size,
    cities: [...cities]
  };
}

/* =========================================================
   Создание DOM-элементов
   ========================================================= */

function createUserCard(user) {
  const card = document.createElement('article');
  card.className = 'user-card';

  const name = document.createElement('h2');
  name.className = 'user-card__name';
  name.textContent = user.name;

  const username = document.createElement('p');
  username.className = 'user-card__username';
  username.textContent = '@' + user.username;

  const email = createField('Email', user.email);
  const city = createField('Город', user.address.city);
  const company = createField('Компания', user.company.name);

  card.append(name, username, email, city, company);

  return card;
}

function createField(label, value) {
  const p = document.createElement('p');
  p.className = 'user-card__field';

  const labelSpan = document.createElement('span');
  labelSpan.textContent = label + ': ';

  p.append(labelSpan, document.createTextNode(value));

  return p;
}

function renderUsers(users) {
  elements.users.innerHTML = '';

  if (users.length === 0) return;

  const fragment = document.createDocumentFragment();
  users.forEach(user => fragment.appendChild(createUserCard(user)));
  elements.users.appendChild(fragment);
}

/* =========================================================
   Отрисовка статуса и статистики
   ========================================================= */

function renderStatus() {
  elements.status.innerHTML = '';

  if (state.isLoading) {
    elements.status.appendChild(
      createStatusMessage('Загрузка...', 'loading')
    );
    return;
  }

  if (state.error) {
    elements.status.appendChild(
      createStatusMessage(
        `Не удалось загрузить данные: ${state.error}`,
        'error'
      )
    );
    return;
  }

  if (!state.hasLoaded) {
    elements.status.appendChild(
      createStatusMessage(
        'Данные ещё не загружены. Нажмите «Загрузить».',
        'empty'
      )
    );
    return;
  }

  if (state.users.length > 0 && getFilteredUsers(state.users, state.filter).length === 0) {
    elements.status.appendChild(
      createStatusMessage('По запросу ничего не найдено.', 'empty')
    );
  }
}

function createStatusMessage(text, type) {
  const div = document.createElement('div');
  div.className = `status__message status__message--${type}`;
  div.textContent = text;
  return div;
}

function renderStats() {
  elements.stats.innerHTML = '';

  if (!state.hasLoaded || state.users.length === 0) return;

  const filtered = getFilteredUsers(state.users, state.filter);
  const stats = getStats(state.users, filtered);

  const box = document.createElement('div');
  box.className = 'stats__box';

  const total = document.createElement('p');
  total.textContent = `Всего пользователей: ${stats.total}`;

  const shown = document.createElement('p');
  shown.textContent = `Отображается после фильтрации: ${stats.shown}`;

  const cities = document.createElement('p');
  cities.textContent = `Уникальных городов: ${stats.citiesCount}`;

  const citiesList = document.createElement('p');
  citiesList.className = 'stats__cities';
  citiesList.textContent = stats.cities.join(', ');

  box.append(total, shown, cities, citiesList);
  elements.stats.appendChild(box);
}

/* =========================================================
   Главная функция render
   ========================================================= */

function render() {
  const isBusy = state.isLoading;

  elements.loadBtn.disabled = isBusy;
  elements.refreshBtn.disabled = isBusy;
  elements.filterInput.disabled = !state.hasLoaded || isBusy;

  renderStatus();

  if (state.isLoading) {
    elements.users.innerHTML = '';
    elements.stats.innerHTML = '';
    return;
  }

  const filtered = getFilteredUsers(state.users, state.filter);
  renderUsers(filtered);
  renderStats();
}

/* =========================================================
   Обработчики событий
   ========================================================= */

elements.loadBtn.addEventListener('click', loadUsers);
elements.refreshBtn.addEventListener('click', loadUsers);

elements.filterInput.addEventListener('input', event => {
  setFilter(event.target.value);
});

/* =========================================================
   Стартовый рендер
   ========================================================= */

render();