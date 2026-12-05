const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

let books = [
  { id: 1, title: 'Война и мир', author: 'Лев Толстой', year: 1869, available: true },
  { id: 2, title: 'Преступление и наказание', author: 'Фёдор Достоевский', year: 1866, available: false },
  { id: 3, title: 'Мастер и Маргарита', author: 'Михаил Булгаков', year: 1967, available: true },
  { id: 4, title: '1984', author: 'Джордж Оруэлл', year: 1949, available: true },
  { id: 5, title: 'Гарри Поттер', author: 'Дж. К. Роулинг', year: 1997, available: false },
  { id: 6, title: 'Дюна', author: 'Фрэнк Герберт', year: 1965, available: true }
];
let nextId = 7;

app.get('/api/books', (req, res) => {
  const { available, author } = req.query;
  let result = books;
  if (available !== undefined) {
    result = result.filter(b => b.available === (available === 'true'));
  }
  if (author !== undefined) {
    result = result.filter(b => b.author.toLowerCase().includes(author.toLowerCase()));
  }
  res.json(result);
});

app.get('/api/books/:id', (req, res) => {
  const book = books.find(b => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Not found' });
  res.json(book);
});

app.post('/api/books', (req, res) => {
  const { title, author, year, available } = req.body;
  if (!title || title.trim() === '') return res.status(400).json({ error: 'title is required' });
  if (!author || author.trim() === '') return res.status(400).json({ error: 'author is required' });
  
  const newBook = { id: nextId++, title: title.trim(), author: author.trim(), year: year || null, available: available === true };
  books.push(newBook);
  res.status(201).json(newBook);
});

app.get('/api/info', (req, res) => {
  res.json({ name: 'Books API', version: 1, books: books.length });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
  console.log("Server started on http://localhost:" + PORT);
});
