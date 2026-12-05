const API_URL = '/api/books'; // Относительный путь, так как мы на том же сервере

const els = {
  form: document.getElementById('book-form'),
  title: document.getElementById('title'),
  author: document.getElementById('author'),
  year: document.getElementById('year'),
  available: document.getElementById('available'),
  message: document.getElementById('message'),
  list: document.getElementById('book-list'),
  refreshBtn: document.getElementById('refresh-btn')
};

let books = [];

// Обертка для запросов (как в лекции)
async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let msg = `HTTP ${response.status}`;
    try { const data = await response.json(); msg = data.error || msg; } catch {}
    throw new Error(msg);
  }
  if (response.status === 204) return null;
  return response.json();
}

function showMessage(text, type = '') {
  els.message.textContent = text;
  els.message.className = type;
  setTimeout(() => { els.message.textContent = ''; els.message.className = ''; }, 3000);
}

// --- Чтение ---
async function loadBooks() {
  try {
    books = await request(API_URL);
    render();
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

// --- Создание ---
els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = els.title.value.trim();
  const author = els.author.value.trim();
  const year = els.year.value ? Number(els.year.value) : null;
  const available = els.available.checked;

  if (!title || !author) {
    showMessage('Заполните название и автора', 'error');
    return;
  }

  try {
    await request(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, author, year, available })
    });
    els.form.reset();
    await loadBooks();
    showMessage('Книга добавлена', 'success');
  } catch (error) {
    showMessage(error.message, 'error');
  }
});

// --- Удаление ---
async function deleteBook(id) {
  if (!confirm('Удалить эту книгу?')) return;
  try {
    await request(`${API_URL}/${id}`, { method: 'DELETE' });
    await loadBooks();
    showMessage('Книга удалена', 'success');
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

// --- Отображение ---
function render() {
  els.list.innerHTML = '';
  if (books.length === 0) {
    els.list.innerHTML = '<li style="color: #6b7280;">Список пуст</li>';
    return;
  }

  books.forEach(book => {
    const li = document.createElement('li');
    li.className = 'book-item';

    const info = document.createElement('div');
    info.className = 'book-info';

    const title = document.createElement('strong');
    title.textContent = book.title; // Безопасный вывод (textContent)

    const details = document.createElement('span');
    details.textContent = `${book.author} · ${book.year || '—'} · ${book.available ? 'Доступна' : 'Выдана'}`;

    info.append(title, details);

    const btn = document.createElement('button');
    btn.className = 'btn-delete';
    btn.textContent = 'Удалить';
    btn.addEventListener('click', () => deleteBook(book.id));

    li.append(info, btn);
    els.list.appendChild(li);
  });
}

els.refreshBtn.addEventListener('click', loadBooks);

// Старт
loadBooks();