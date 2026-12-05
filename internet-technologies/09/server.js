const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const db = new Database('data.db');
db.pragma('foreign_keys = ON'); // Включаем проверку внешних ключей

// Создаём таблицы
db.exec(`
  CREATE TABLE IF NOT EXISTS shelves (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  );
  
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    shelf_id INTEGER NOT NULL,
    FOREIGN KEY (shelf_id) REFERENCES shelves(id)
  );
  
  CREATE TABLE IF NOT EXISTS transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    from_shelf_id INTEGER NOT NULL,
    to_shelf_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (book_id) REFERENCES books(id),
    FOREIGN KEY (from_shelf_id) REFERENCES shelves(id),
    FOREIGN KEY (to_shelf_id) REFERENCES shelves(id),
    CHECK(from_shelf_id <> to_shelf_id)
  );
`);

// Заполняем начальными данными, если пусто
const shelfCount = db.prepare('SELECT COUNT(*) AS c FROM shelves').get().c;
if (shelfCount === 0) {
  db.prepare('INSERT INTO shelves (id, name) VALUES (?, ?)').run(1, 'Полка А');
  db.prepare('INSERT INTO shelves (id, name) VALUES (?, ?)').run(2, 'Полка Б');
  
  const insertBook = db.prepare('INSERT INTO books (title, author, shelf_id) VALUES (?, ?, ?)');
  insertBook.run('Война и мир', 'Лев Толстой', 1);
  insertBook.run('1984', 'Джордж Оруэлл', 1);
  insertBook.run('Дюна', 'Фрэнк Герберт', 2);
}

/* =========================================================
   Транзакция перевода книги
   ========================================================= */
const transferBookTx = db.transaction((bookId, fromShelfId, toShelfId) => {
  // 1. Проверяем, что книга есть на исходной полке
  const book = db.prepare('SELECT * FROM books WHERE id = ? AND shelf_id = ?').get(bookId, fromShelfId);
  if (!book) throw new Error('BOOK_NOT_FOUND_ON_SOURCE');

  // 2. Проверяем, что целевая полка существует
  const targetShelf = db.prepare('SELECT * FROM shelves WHERE id = ?').get(toShelfId);
  if (!targetShelf) throw new Error('DESTINATION_NOT_FOUND');

  // 3. Обновляем книгу
  db.prepare('UPDATE books SET shelf_id = ? WHERE id = ?').run(toShelfId, bookId);

  // 4. Записываем в историю
  db.prepare('INSERT INTO transfers (book_id, from_shelf_id, to_shelf_id) VALUES (?, ?, ?)')
    .run(bookId, fromShelfId, toShelfId);
});

/* =========================================================
   Маршрут перевода (POST)
   ========================================================= */
app.post('/api/transfers', (req, res) => {
  const { bookId, fromShelfId, toShelfId } = req.body;

  // Валидация
  if (!Number.isInteger(bookId) || !Number.isInteger(fromShelfId) || !Number.isInteger(toShelfId)) {
    return res.status(400).json({ error: 'Некорректные параметры' });
  }
  if (fromShelfId === toShelfId) {
    return res.status(400).json({ error: 'Нельзя перевести на ту же полку' });
  }

  try {
    transferBookTx(bookId, fromShelfId, toShelfId);
    res.status(201).json({ message: 'Книга успешно переведена' });
  } catch (error) {
    if (error.message === 'BOOK_NOT_FOUND_ON_SOURCE') {
      return res.status(404).json({ error: 'Книга не найдена на исходной полке' });
    }
    if (error.message === 'DESTINATION_NOT_FOUND') {
      return res.status(404).json({ error: 'Целевая полка не найдена' });
    }
    console.error(error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
});

/* =========================================================
   Вспомогательные маршруты для интерфейса
   ========================================================= */
app.get('/api/shelves', (req, res) => {
  res.json(db.prepare('SELECT * FROM shelves').all());
});

app.get('/api/books', (req, res) => {
  const books = db.prepare(`
    SELECT b.*, s.name AS shelf_name 
    FROM books b JOIN shelves s ON b.shelf_id = s.id
  `).all();
  res.json(books);
});

app.get('/api/transfers', (req, res) => {
  const transfers = db.prepare('SELECT * FROM transfers ORDER BY id DESC LIMIT 10').all();
  res.json(transfers);
});

// Тестовый маршрут для сбоя (для проверки rollback)
app.post('/api/test-rollback', (req, res) => {
  try {
    db.transaction(() => {
      // 1. Меняем полку
      db.prepare('UPDATE books SET shelf_id = 2 WHERE id = 1').run();
      // 2. Искусственно вызываем ошибку
      throw new Error('Искусственный сбой!');
    })();
  } catch (error) {
    res.status(500).json({ error: 'Транзакция отменена', details: error.message });
  }
});

app.listen(PORT, () => console.log(`Server started on http://localhost:${PORT}`));