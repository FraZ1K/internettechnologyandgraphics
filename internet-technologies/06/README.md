# Практическая работа №6. REST API с SQLite

## Установка и запуск
Установка зависимостей:
npm install

Запуск сервера:
npm start

Сервер доступен по адресу: http://localhost:3000
База данных SQLite создаётся автоматически в файле data.db при первом запуске.

## Схема таблицы
Таблица books:
- id INTEGER PRIMARY KEY AUTOINCREMENT
- title TEXT NOT NULL
- author TEXT NOT NULL
- year INTEGER
- available INTEGER NOT NULL DEFAULT 0

## Список маршрутов и SQL
| Метод | URL | SQL | Успешный код | Ошибки |
|-------|-----|-----|--------------|--------|
| GET | /api/books | SELECT с WHERE (фильтры) | 200 | — |
| GET | /api/books/:id | SELECT WHERE id = ? | 200 | 404 |
| POST | /api/books | INSERT INTO books | 201 | 400 |
| PATCH | /api/books/:id | UPDATE books SET ... WHERE id = ? | 200 | 400, 404 |
| DELETE | /api/books/:id | DELETE FROM books WHERE id = ? | 204 | 404 |

## Примеры POST и PATCH

POST /api/books
Content-Type: application/json
{
  "title": "Новая книга",
  "author": "Иван Иванов",
  "year": 2024,
  "available": true
}
Ответ: 201 Created + JSON с новым id.

PATCH /api/books/1
Content-Type: application/json
{
  "available": false
}
Ответ: 200 OK + обновлённый объект (поле available изменилось).

## Query-параметры
1. GET /api/books?available=true — только доступные книги (WHERE available = 1).
2. GET /api/books?author=Толстой — книги автора с подстрокой "Толстой" (WHERE author LIKE '%Толстой%').

## Правила валидации
- POST: title и author обязательны (не пустые строки), иначе 400.
- POST: year должен быть положительным целым числом (если передан), иначе 400.
- PATCH: title и author не могут быть пустыми, иначе 400.
- PATCH/DELETE: если id не найден, возвращается 404.

## Проверка сохранения после перезапуска
1. Запущен сервер (npm start).
2. Создана запись через POST (книга "Тест").
3. Сервер остановлен (Ctrl+C).
4. Сервер запущен снова (npm start).
5. GET /api/books возвращает книгу "Тест" — данные сохранились в data.db.
6. Проверено: записи не удаляются после перезапуска.

## Безопасность SQL
Все значения, пришедшие от клиента (title, author, year, id), передаются в SQL через параметры (знак ?). Конкатенация пользовательского ввода в SQL-строку не используется.