'use strict';

/* =========================================================
   Конфигурация
   ========================================================= */

const API_URL = 'https://jsonplaceholder.typicode.com/posts';
const POSTS_LIMIT = 10;

/* =========================================================
   Состояние приложения
   ========================================================= */

const state = {
  posts: [],         // загруженные публикации
  filter: '',        // строка поиска
  isLoading: false,  // идёт ли первоначальная загрузка
  isSaving: false,   // идёт ли POST / PATCH / DELETE
  error: null,       // общая ошибка загрузки
  editingId: null,   // null — создание, число — редактирование
  hasLoaded: false   // была ли успешная загрузка
};

/* =========================================================
   Ссылки на DOM
   ========================================================= */

const elements = {
  form: document.getElementById('post-form'),
  formTitle: document.getElementById('form-title'),
  titleInput: document.getElementById('title-input'),
  bodyInput: document.getElementById('body-input'),
  formError: document.getElementById('form-error'),
  saveBtn: document.getElementById('save-btn'),
  cancelBtn: document.getElementById('cancel-btn'),
  loadBtn: document.getElementById('load-btn'),
  filterInput: document.getElementById('filter-input'),
  status: document.getElementById('status'),
  posts: document.getElementById('posts')
};

/* =========================================================
   Сетевой слой
   ========================================================= */

async function request(url, options = {}) {
  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  // DELETE у JSONPlaceholder возвращает пустое тело
  if (response.status === 204) {
    return null;
  }

  return response.json();
}

async function loadPosts() {
  state.isLoading = true;
  state.error = null;
  render();

  try {
    const posts = await request(`${API_URL}?_limit=${POSTS_LIMIT}`);
    state.posts = posts;
    state.hasLoaded = true;
  } catch (error) {
    state.error = error.message;
    state.posts = [];
    state.hasLoaded = false;
  } finally {
    state.isLoading = false;
    render();
  }
}

async function createPost(data) {
  const created = await request(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      ...data,
      userId: 1
    })
  });

  // JSONPlaceholder возвращает объект с новым id
  state.posts = [created, ...state.posts];
}

async function updatePost(id, data) {
  const updated = await request(`${API_URL}/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  state.posts = state.posts.map(post =>
    post.id === id ? { ...post, ...updated } : post
  );
}

async function deletePost(id) {
  await request(`${API_URL}/${id}`, {
    method: 'DELETE'
  });

  state.posts = state.posts.filter(post => post.id !== id);
}

/* =========================================================
   Действия (изменяют состояние и вызывают render)
   ========================================================= */

async function handleSubmit(event) {
  event.preventDefault();

  if (state.isSaving) return;

  const title = elements.titleInput.value.trim();
  const body = elements.bodyInput.value.trim();

  if (!title || !body) {
    showFormError('Заполните заголовок и текст публикации.');
    return;
  }

  hideFormError();

  state.isSaving = true;
  state.error = null;
  render();

  try {
    if (state.editingId === null) {
      await createPost({ title, body });
    } else {
      await updatePost(state.editingId, { title, body });
    }

    resetForm();
  } catch (error) {
    showFormError(`Не удалось сохранить: ${error.message}`);
  } finally {
    state.isSaving = false;
    render();
  }
}

async function handleDelete(id) {
  if (state.isSaving) return;

  state.isSaving = true;
  state.error = null;
  render();

  try {
    await deletePost(id);

    // если удалили ту запись, которая была в режиме редактирования
    if (state.editingId === id) {
      resetForm();
    }
  } catch (error) {
    state.error = `Не удалось удалить: ${error.message}`;
  } finally {
    state.isSaving = false;
    render();
  }
}

function startEditing(post) {
  state.editingId = post.id;
  elements.titleInput.value = post.title;
  elements.bodyInput.value = post.body;
  hideFormError();
  render();
  elements.titleInput.focus();
}

function resetForm() {
  state.editingId = null;
  elements.form.reset();
  hideFormError();
  render();
}

function setFilter(value) {
  state.filter = value.trim().toLowerCase();
  render();
}

/* =========================================================
   Производные данные
   ========================================================= */

function getFilteredPosts(posts, filter) {
  if (!filter) return posts;

  return posts.filter(post => {
    const title = post.title.toLowerCase();
    const body = post.body.toLowerCase();
    return title.includes(filter) || body.includes(filter);
  });
}

/* =========================================================
   Создание DOM
   ========================================================= */

function createPostCard(post) {
  const card = document.createElement('article');
  card.className = 'post-card';
  if (post.id === state.editingId) {
    card.classList.add('post-card--editing');
  }

  const meta = document.createElement('div');
  meta.className = 'post-card__meta';
  meta.textContent = `ID: ${post.id}`;

  const title = document.createElement('h3');
  title.className = 'post-card__title';
  title.textContent = post.title;

  const body = document.createElement('p');
  body.className = 'post-card__body';
  body.textContent = post.body;

  const actions = document.createElement('div');
  actions.className = 'post-card__actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.textContent = 'Редактировать';
  editBtn.disabled = state.isSaving;
  editBtn.addEventListener('click', () => startEditing(post));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.textContent = 'Удалить';
  deleteBtn.className = 'btn-danger';
  deleteBtn.disabled = state.isSaving;
  deleteBtn.addEventListener('click', () => handleDelete(post.id));

  actions.append(editBtn, deleteBtn);
  card.append(meta, title, body, actions);

  return card;
}

function renderPosts(posts) {
  elements.posts.innerHTML = '';

  if (posts.length === 0) return;

  const fragment = document.createDocumentFragment();
  posts.forEach(post => fragment.appendChild(createPostCard(post)));
  elements.posts.appendChild(fragment);
}

/* =========================================================
   Статус и форма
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
      createStatusMessage(state.error, 'error')
    );
    return;
  }

  if (!state.hasLoaded) {
    elements.status.appendChild(
      createStatusMessage(
        'Публикации ещё не загружены. Нажмите «Загрузить».',
        'empty'
      )
    );
    return;
  }

  if (
    state.posts.length > 0 &&
    getFilteredPosts(state.posts, state.filter).length === 0
  ) {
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

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function hideFormError() {
  elements.formError.textContent = '';
  elements.formError.hidden = true;
}

/* =========================================================
   Главная функция render
   ========================================================= */

function render() {
  // форма
  const isEditing = state.editingId !== null;

  elements.formTitle.textContent = isEditing
    ? `Редактирование публикации #${state.editingId}`
    : 'Новая публикация';

  elements.saveBtn.textContent = isEditing
    ? 'Сохранить изменения'
    : 'Сохранить';

  elements.saveBtn.disabled = state.isSaving;
  elements.cancelBtn.hidden = !isEditing;
  elements.cancelBtn.disabled = state.isSaving;

  // панель
  elements.loadBtn.disabled = state.isLoading || state.isSaving;
  elements.filterInput.disabled = !state.hasLoaded || state.isLoading;

  // список и статус
  renderStatus();

  if (state.isLoading) {
    elements.posts.innerHTML = '';
    return;
  }

  const filtered = getFilteredPosts(state.posts, state.filter);
  renderPosts(filtered);
}

/* =========================================================
   Обработчики
   ========================================================= */

elements.form.addEventListener('submit', handleSubmit);

elements.cancelBtn.addEventListener('click', () => {
  resetForm();
});

elements.loadBtn.addEventListener('click', loadPosts);

elements.filterInput.addEventListener('input', event => {
  setFilter(event.target.value);
});

/* =========================================================
   Старт
   ========================================================= */

render();
loadPosts();