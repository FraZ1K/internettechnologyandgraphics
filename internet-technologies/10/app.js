const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

function createApp(db) {
  const app = express();
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.json());

  // Инициализация таблиц (используем переданную базу, чтобы тесты работали с :memory:)
  db.exec(`
    CREATE TABLE IF NOT EXISTS shelves (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, author TEXT NOT NULL, shelf_id INTEGER NOT NULL,
      FOREIGN KEY (shelf_id) REFERENCES shelves(id)
    );
    CREATE TABLE IF NOT EXISTS transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL,
      from_shelf_id INTEGER NOT NULL, to_shelf_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id) REFERENCES books(id),
      CHECK(from_shelf_id <> to_shelf_id)
    );
  `);

  // --- МАРШРУТЫ (как в ЛР9) ---
  app.get('/api/books', (req, res) => {
    const books = db.prepare(`
      SELECT b.*, s.name AS shelf_name FROM books b JOIN shelves s ON b.shelf_id = s.id
    `).all();
    res.json(books);
  });

  app.get('/api/shelves', (req, res) => {
    res.json(db.prepare('SELECT * FROM shelves').all());
  });

  app.post('/api/transfers', (req, res) => {
    const { bookId, fromShelfId, toShelfId } = req.body;
    if (!Number.isInteger(bookId) || !Number.isInteger(fromShelfId) || !Number.isInteger(toShelfId) || fromShelfId === toShelfId) {
      return res.status(400).json({ error: 'Некорректные параметры' });
    }

    const transferTx = db.transaction(() => {
      const book = db.prepare('SELECT * FROM books WHERE id = ? AND shelf_id = ?').get(bookId, fromShelfId);
      if (!book) throw new Error('BOOK_NOT_FOUND');
      db.prepare('UPDATE books SET shelf_id = ? WHERE id = ?').run(toShelfId, bookId);
      db.prepare('INSERT INTO transfers (book_id, from_shelf_id, to_shelf_id) VALUES (?, ?, ?)').run(bookId, fromShelfId, toShelfId);
    });

    try {
      transferTx();
      res.status(201).json({ message: 'Книга переведена' });
    } catch (e) {
      res.status(404).json({ error: 'Книга не найдена' });
    }
  });

  return app;
}

module.exports = { createApp };