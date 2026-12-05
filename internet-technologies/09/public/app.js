const els = {
  form: document.getElementById('transfer-form'),
  bookSelect: document.getElementById('book-select'),
  toShelfSelect: document.getElementById('to-shelf-select'),
  message: document.getElementById('message'),
  bookList: document.getElementById('book-list'),
  transferList: document.getElementById('transfer-list')
};

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

async function loadData() {
  try {
    const [books, shelves, transfers] = await Promise.all([
      request('/api/books'),
      request('/api/shelves'),
      request('/api/transfers')
    ]);

    // Заполняем селекты
    els.bookSelect.innerHTML = books.map(b => 
      `<option value="${b.id}">${b.title} (на ${b.shelf_name})</option>`
    ).join('');

    els.toShelfSelect.innerHTML = shelves.map(s => 
      `<option value="${s.id}">${s.name}</option>`
    ).join('');

    // Отрисовываем список книг
    els.bookList.innerHTML = books.map(b => 
      `<li class="book-item"><span>${b.title}</span> <span>${b.shelf_name}</span></li>`
    ).join('');

    // Отрисовываем историю
    els.transferList.innerHTML = transfers.length ? transfers.map(t => 
      `<li class="book-item"><span>Книга ID ${t.book_id}</span> <span>Из ${t.from_shelf_id} в ${t.to_shelf_id}</span></li>`
    ).join('') : '<li>История пуста</li>';

  } catch (error) {
    els.message.textContent = error.message;
    els.message.className = 'error';
  }
}

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const bookId = Number(els.bookSelect.value);
  const toShelfId = Number(els.toShelfSelect.value);
  
  // Узнаем текущую полку книги
  const book = await request('/api/books');
  const currentBook = book.find(b => b.id === bookId);
  if (!currentBook) return;
  
  const fromShelfId = currentBook.shelf_id;

  try {
    await request('/api/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId, fromShelfId, toShelfId })
    });
    els.message.textContent = 'Книга переведена!';
    els.message.className = 'success';
    loadData();
  } catch (error) {
    els.message.textContent = error.message;
    els.message.className = 'error';
  }
});

loadData();