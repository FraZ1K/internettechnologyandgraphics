# Практическая работа №4. CRUD-интерфейс для публикаций
## Как запустить проект?
1. Создать папку `internet-technologies/04/`.
2. Положить в неё `index.html`, `style.css`, `app.js`, `README.md`.
3. Открыть `index.html` в браузере (двойной клик или Live Server).
4. Открыть DevTools → Network, чтобы видеть запросы.

## Какой API используется?
Учебный сервис JSONPlaceholder:
- Список: `GET https://jsonplaceholder.typicode.com/posts?_limit=10`
- Создание: `POST https://jsonplaceholder.typicode.com/posts`
- Изменение: `PATCH https://jsonplaceholder.typicode.com/posts/:id`
- Удаление: `DELETE https://jsonplaceholder.typicode.com/posts/:id`

## Какие HTTP-методы реализованы?
| Операция   | Метод  | Где в коде          |
|------------|--------|---------------------|
| Чтение     | GET    | `loadPosts()`       |
| Создание   | POST   | `createPost(data)`  |
| Изменение  | PATCH  | `updatePost(id, data)` |
| Удаление   | DELETE | `deletePost(id)`    |

## Как устроено состояние приложения?
Всё состояние хранится в одном объекте `state` в `app.js`:

    const state = {
      posts: [],         // загруженные публикации
      filter: '',        // строка поиска
      isLoading: false,  // идёт ли GET
      isSaving: false,   // идёт ли POST / PATCH / DELETE
      error: null,       // общая ошибка загрузки
      editingId: null,   // null — создание, число — редактирование
      hasLoaded: false   // была ли успешная загрузка
    };

`editingId` различает два режима формы:
- `null` — создание новой публикации (POST);
- число — редактирование записи с этим id (PATCH).

## Как обрабатываются ошибки?
Сетевой слой `request()` проверяет `response.ok` и бросает
`Error` с кодом ответа. Каждая операция (`loadPosts`,
`createPost`, `updatePost`, `deletePost`) обёрнута в `try/catch`:
- `loadPosts` пишет текст в `state.error` → сообщение в блоке статуса.
- `createPost` / `updatePost` показывают ошибку под формой
  через `showFormError()`.
- `deletePost` пишет ошибку в `state.error` → сообщение в блоке статуса.
В `finally` флаг `isSaving` / `isLoading` сбрасывается, поэтому
интерфейс не зависает.

## Что происходит после успешного POST, PATCH и DELETE?
- **POST** — сервер возвращает созданный объект (с новым `id`).
  Он добавляется в начало `state.posts`. Форма очищается,
  `editingId` сбрасывается в `null`.
- **PATCH** — сервер возвращает обновлённый объект.
  Соответствующий элемент `state.posts` заменяется через `map`.
  Форма очищается, режим редактирования сбрасывается.
- **DELETE** — тело ответа обычно пустое (204/200).
  Запись удаляется из `state.posts` через `filter`.
  Если удалялась запись, которая была в режиме редактирования,
  форма сбрасывается.
После любого изменения вызывается `render()`, и DOM строится
заново из `state`.

## Почему изменения исчезают после полной перезагрузки страницы?
JSONPlaceholder — учебный сервис. Он принимает POST, PATCH и DELETE
и возвращает правдоподобные ответы, но **реально не сохраняет
изменения в базе**. Поэтому:
- запросы по-настоящему отправляются (это видно в Network);
- локальное состояние обновляется после успешного ответа;
- но после перезагрузки `loadPosts()` снова получает исходные
  10 публикаций с сервера.
Это ожидаемое поведение для данной лабораторной работы.

## Как проверялось в DevTools → Network?
В Network были найдены и проверены четыре запроса:
1. **GET** `/posts?_limit=10` — Status `200 OK`,
   Response — массив из 10 объектов.
2. **POST** `/posts` — Status `201 Created`,
   Request Payload содержит `title`, `body`, `userId`,
   Response — объект с новым `id` (101).
3. **PATCH** `/posts/:id` — Status `200 OK`,
   Request Payload содержит только изменённые поля,
   Response — обновлённый объект.
4. **DELETE** `/posts/:id` — Status `200 OK` (или `204`),
   Response — пустой объект `{}`.
Для каждого запроса смотрели: URL, Method, Status Code,
Request Payload (если есть) и Response.
1. 
## Какие поля участвуют в фильтрации?
Фильтрация работает по уже загруженному `state.posts`
(без новых запросов):
- `title`;
- `body`.
Функция `getFilteredPosts(posts, filter)` возвращает новый массив,
исходный `state.posts` не изменяется.