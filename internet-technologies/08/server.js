const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const db = new Database('data.db');

db.prepare(`
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    year INTEGER,
    available INTEGER NOT NULL DEFAULT 0
  )
`).run();

// Заполняем базу 25 книгами для демонстрации пагинации
const count = db.prepare('SELECT COUNT(*) AS c FROM books').get().c;
if (count === 0) {
  const insert = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
  for (let i = 1; i <= 25; i++) {
    insert.run(`Книга ${i}`, `Автор ${i % 5}`, 1950 + i, i % 2);
  }
}

// Вспомогательные функции
function parsePositiveInt(raw, defaultValue, maxValue) {
  if (raw === undefined) return defaultValue;
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const value = Number(raw);
  return (Number.isSafeInteger(value) && value <= maxValue) ? value : null;
}

function parseDone(raw) {
  if (raw === undefined || raw === '') return undefined;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return null;
}

/* =========================================================
   Главный маршрут GET /api/books (с поиском, фильтром, сортировкой, пагинацией)
   ========================================================= */
app.get('/api/books', (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 1000000);
  const limit = parsePositiveInt(req.query.limit, 5, 50);
  const available = parseDone(req.query.available);
  const search = req.query.search ?? '';
  const sort = req.query.sort ?? 'id';
  const order = req.query.order ?? 'asc';

  const sortColumns = { id: 'id', title: 'title', year: 'year' };

  if (page === null || limit === null || available === null ||
      typeof search !== 'string' || search.length > 100 ||
      !Object.hasOwn(sortColumns, sort) || !['asc', 'desc'].includes(order)) {
    return res.status(400).json({ error: 'Некорректные параметры запроса' });
  }

  const where = [];
  const params = [];

  if (search.trim()) {
    where.push('title LIKE ?');
    params.push('%' + search.trim() + '%');
  }
  if (available !== undefined) {
    where.push('available = ?');
    params.push(available ? 1 : 0);
  }

  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  
  // Считаем общее количество подходящих записей
  const total = db.prepare(`SELECT COUNT(*) AS total FROM books ${whereSql}`).get(...params).total;

  // Пагинация
  const offset = (page - 1) * limit;
  const sortSql = sortColumns[sort];
  const orderSql = order.toUpperCase();

  const rows = db.prepare(
    `SELECT * FROM books ${whereSql} ORDER BY ${sortSql} ${orderSql}, id ASC LIMIT ? OFFSET ?`
  ).all(...params, limit, offset);

  const items = rows.map(r => ({ ...r, available: Boolean(r.available) }));

  res.json({
    items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

/* Остальные CRUD маршруты (без изменений) */
app.get('/api/books/:id', (req, res) => {
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json({ ...book, available: Boolean(book.available) });
});

app.post('/api/books', (req, res) => {
  const { title, author, year, available } = req.body;
  if (!title || !author) return res.status(400).json({ error: 'title и author обязательны' });
  const info = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)')
    .run(title.trim(), author.trim(), year || null, available ? 1 : 0);
  const newBook = db.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ...newBook, available: Boolean(newBook.available) });
});

app.patch('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
  if (!current) return res.status(404).json({ error: 'Book not found' });
  
  const available = req.body.available !== undefined ? (req.body.available ? 1 : 0) : current.available;
  db.prepare('UPDATE books SET available = ? WHERE id = ?').run(available, id);
  
  const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
  res.json({ ...updated, available: Boolean(updated.available) });
});

app.delete('/api/books/:id', (req, res) => {
  const info = db.prepare('DELETE FROM books WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: 'Book not found' });
  res.status(204).end();
});

app.listen(PORT, () => console.log(`Server started on http://localhost:${PORT}`));