const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;

// Подключаем статические файлы из папки public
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

// Если база пустая — создадим тестовые записи
const count = db.prepare('SELECT COUNT(*) AS c FROM books').get().c;
if (count === 0) {
  const insert = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
  insert.run('Война и мир', 'Лев Толстой', 1869, 1);
  insert.run('1984', 'Джордж Оруэлл', 1949, 1);
  insert.run('Дюна', 'Фрэнк Герберт', 1965, 0);
}

/* =========================================================
   API МАРШРУТЫ (как в ЛР6)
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
  res.json(rows.map(row => ({ ...row, available: Boolean(row.available) })));
});

app.post('/api/books', (req, res) => {
  const { title, author, year, available } = req.body;
  
  if (!title || title.trim() === '') return res.status(400).json({ error: 'title обязателен' });
  if (!author || author.trim() === '') return res.status(400).json({ error: 'author обязателен' });

  const info = db.prepare(
    'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)'
  ).run(title.trim(), author.trim(), year || null, available ? 1 : 0);

  const newBook = db.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ...newBook, available: Boolean(newBook.available) });
});

app.patch('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
  if (!current) return res.status(404).json({ error: 'Book not found' });

  const title = req.body.title !== undefined ? String(req.body.title).trim() : current.title;
  const author = req.body.author !== undefined ? String(req.body.author).trim() : current.author;
  const available = req.body.available !== undefined ? (req.body.available ? 1 : 0) : current.available;

  if (!title || !author) return res.status(400).json({ error: 'title и author не могут быть пустыми' });

  db.prepare('UPDATE books SET title = ?, author = ?, available = ? WHERE id = ?').run(title, author, available, id);
  const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
  res.json({ ...updated, available: Boolean(updated.available) });
});

app.delete('/api/books/:id', (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM books WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Book not found' });
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`Server started on http://localhost:${PORT}`);
});