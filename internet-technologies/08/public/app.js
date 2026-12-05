const els = {
  form: document.getElementById('book-form'),
  search: document.getElementById('search'),
  filterAvailable: document.getElementById('filter-available'),
  sort: document.getElementById('sort'),
  limit: document.getElementById('limit'),
  list: document.getElementById('book-list'),
  prevBtn: document.getElementById('prev-btn'),
  nextBtn: document.getElementById('next-btn'),
  pageInfo: document.getElementById('page-info'),
  message: document.getElementById('message')
};

let filters = { search: '', available: '', sort: 'id', limit: 5, page: 1 };
let pagination = { page: 1, limit: 5, total: 0, pages: 0 };

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
}

function makeUrl() {
  const params = new URLSearchParams({
    search: filters.search,
    sort: filters.sort,
    order: 'asc',
    page: String(filters.page),
    limit: String(filters.limit)
  });
  if (filters.available !== '') params.set('available', filters.available);
  return '/api/books?' + params.toString();
}

async function loadBooks() {
  try {
    const data = await request(makeUrl());
    pagination = data.pagination;
    
    els.list.innerHTML = '';
    if (data.items.length === 0) {
      els.list.innerHTML = '<li>Ничего не найдено</li>';
    } else {
      data.items.forEach(book => {
        const li = document.createElement('li');
        li.className = 'book-item';
        li.textContent = `${book.title} — ${book.author} (${book.year || '—'}) [${book.available ? 'Доступна' : 'Выдана'}]`;
        els.list.appendChild(li);
      });
    }

    els.pageInfo.textContent = `Страница ${pagination.page} из ${pagination.pages || 1} (всего ${pagination.total})`;
    els.prevBtn.disabled = pagination.page <= 1;
    els.nextBtn.disabled = pagination.page >= pagination.pages;
  } catch (error) {
    els.message.textContent = error.message;
    els.message.className = 'error';
  }
}

// Обработчики фильтров
els.search.addEventListener('input', (e) => {
  filters.search = e.target.value;
  filters.page = 1; // Сбрасываем на 1 страницу при поиске
  loadBooks();
});

els.filterAvailable.addEventListener('change', (e) => {
  filters.available = e.target.value;
  filters.page = 1;
  loadBooks();
});

els.sort.addEventListener('change', (e) => {
  filters.sort = e.target.value;
  filters.page = 1;
  loadBooks();
});

els.limit.addEventListener('change', (e) => {
  filters.limit = Number(e.target.value);
  filters.page = 1;
  loadBooks();
});

els.prevBtn.addEventListener('click', () => {
  if (filters.page > 1) {
    filters.page--;
    loadBooks();
  }
});

els.nextBtn.addEventListener('click', () => {
  if (filters.page < pagination.pages) {
    filters.page++;
    loadBooks();
  }
});

// Создание
els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('title').value.trim();
  const author = document.getElementById('author').value.trim();
  if (!title || !author) return;

  try {
    await request('/api/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, author })
    });
    els.form.reset();
    filters.page = 1;
    loadBooks();
  } catch (error) {
    els.message.textContent = error.message;
    els.message.className = 'error';
  }
});

loadBooks();