const { createApp } = require('./app');
const Database = require('better-sqlite3');

const PORT = process.env.PORT || 3000;
const db = new Database('data.db');
db.pragma('foreign_keys = ON');

const app = createApp(db);

app.listen(PORT, () => console.log(`Server started on http://localhost:${PORT}`));