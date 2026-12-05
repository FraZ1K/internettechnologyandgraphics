const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const Database = require('better-sqlite3');
const { createApp } = require('../app');

describe('API Books & Transfers', () => {
  let db, server, baseUrl;

  before(async () => {
    // 1. Создаём базу в памяти
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    
    // 2. Создаём приложение (оно автоматически создаст таблицы)
    const app = createApp(db);

    // 3. Заполняем базу тестовыми данными
    db.exec(`INSERT INTO shelves (id, name) VALUES (1, 'A'), (2, 'B')`);
    db.exec(`INSERT INTO books (id, title, author, shelf_id) VALUES (1, 'Книга 1', 'Автор 1', 1)`);

    // 4. Запускаем сервер
    server = app.listen(0);
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });

  test('GET /api/books возвращает список', async () => {
    const res = await fetch(`${baseUrl}/api/books`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.length, 1);
    assert.equal(data[0].title, 'Книга 1');
  });

  test('POST /api/transfers успешно переводит книгу', async () => {
    const res = await fetch(`${baseUrl}/api/transfers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId: 1, fromShelfId: 1, toShelfId: 2 })
    });
    assert.equal(res.status, 201);

    // Проверяем реальные данные в БД
    const book = db.prepare('SELECT * FROM books WHERE id = 1').get();
    assert.equal(book.shelf_id, 2); // Книга переместилась на полку 2
  });

  test('POST /api/transfers с неверными данными даёт 400', async () => {
    const res = await fetch(`${baseUrl}/api/transfers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId: 1, fromShelfId: 1, toShelfId: 1 }) // Одинаковые полки
    });
    assert.equal(res.status, 400);
  });

  test('Транзакция откатывается при ошибке', () => {
    // Пытаемся перевести книгу, которой нет на полке (ошибка внутри транзакции)
    const tx = db.transaction(() => {
      db.prepare('UPDATE books SET shelf_id = 1 WHERE id = 1').run();
      throw new Error('Сбой');
    });

    try { tx(); } catch (e) {}

    // Проверяем, что откат сработал (книга осталась на месте)
    const book = db.prepare('SELECT * FROM books WHERE id = 1').get();
    assert.equal(book.shelf_id, 2); // Осталась на полке 2 (там, где была до вызова tx)
  });
});