const express = require('express');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Подключение к БД (файл создастся автоматически)
const db = new Database('data.db');

// Создание таблицы при запуске
db.prepare(`
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    year INTEGER,
    available INTEGER NOT NULL DEFAULT 0
  )
`).run();

// Если таблица пустая — добавим начальные данные
const count = db.prepare('SELECT COUNT(*) AS c FROM books').get().c;
if (count === 0) {
  const insert = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
  insert.run('Война и мир', 'Лев Толстой', 1869, 1);
  insert.run('Преступление и наказание', 'Фёдор Достоевский', 1866, 0);
  insert.run('Мастер и Маргарита', 'Михаил Булгаков', 1967, 1);
  insert.run('1984', 'Джордж Оруэлл', 1949, 1);
  insert.run('Гарри Поттер', 'Дж. К. Роулинг', 1997, 0);
  insert.run('Дюна', 'Фрэнк Герберт', 1965, 1);
}

/* =========================================================
   GET /api/books (с фильтрацией)
   ========================================================= */
app.get('/api/books', (req, res) => {
  const { available, author } = req.query;
  
  let sql = 'SELECT * FROM books WHERE 1=1';
  const params = [];

  if (available !== undefined) {
    sql += ' AND available = ?';
    params.push(available === 'true' ? 1 : 0);
  }

  if (author !== undefined) {
    sql += ' AND author LIKE ?';
    params.push(`%${author}%`);
  }

  sql += ' ORDER BY id ASC';

  const rows = db.prepare(sql).all(...params);
  
  // Преобразуем available из 0/1 в boolean для ответа
  const result = rows.map(row => ({ ...row, available: Boolean(row.available) }));
  res.json(result);
});

/* =========================================================
   GET /api/books/:id
   ========================================================= */
app.get('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id);

  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }

  res.json({ ...book, available: Boolean(book.available) });
});

/* =========================================================
   POST /api/books
   ========================================================= */
app.post('/api/books', (req, res) => {
  const { title, author, year, available } = req.body;

  // Валидация
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'Поле "title" обязательно' });
  }
  if (!author || typeof author !== 'string' || author.trim() === '') {
    return res.status(400).json({ error: 'Поле "author" обязательно' });
  }
  if (year !== undefined && (!Number.isInteger(year) || year < 0)) {
    return res.status(400).json({ error: 'Поле "year" должно быть положительным целым числом' });
  }

  const info = db.prepare(
    'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)'
  ).run(title.trim(), author.trim(), year || null, available === true ? 1 : 0);

  const newBook = db.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ...newBook, available: Boolean(newBook.available) });
});

/* =========================================================
   PATCH /api/books/:id
   ========================================================= */
app.patch('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM books WHERE id = ?').get(id);

  if (!current) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const title = req.body.title !== undefined ? String(req.body.title).trim() : current.title;
  const author = req.body.author !== undefined ? String(req.body.author).trim() : current.author;
  const year = req.body.year !== undefined ? Number(req.body.year) : current.year;
  const available = req.body.available !== undefined ? (req.body.available ? 1 : 0) : current.available;

  if (!title || !author) {
    return res.status(400).json({ error: 'title и author не могут быть пустыми' });
  }

  db.prepare(
    'UPDATE books SET title = ?, author = ?, year = ?, available = ? WHERE id = ?'
  ).run(title, author, year, available, id);

  const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
  res.json({ ...updated, available: Boolean(updated.available) });
});

/* =========================================================
   DELETE /api/books/:id
   ========================================================= */
app.delete('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM books WHERE id = ?').run(id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Book not found' });
  }

  res.status(204).end();
});

/* =========================================================
   GET /api/info
   ========================================================= */
app.get('/api/info', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS c FROM books').get().c;
  res.json({
    name: 'Books API',
    version: 1,
    books: total
  });
});

/* =========================================================
   404
   ========================================================= */
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

/* =========================================================
   Запуск
   ========================================================= */
app.listen(PORT, () => {
  console.log(`Server started on http://localhost:${PORT}`);
});