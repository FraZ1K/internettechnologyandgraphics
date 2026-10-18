'use strict';

/* =========================================================
   Исходные данные
   ========================================================= */

const values = [];

/* =========================================================
   Ссылки на DOM
   ========================================================= */

const elements = {
  numberInput: document.getElementById('number-input'),
  addBtn: document.getElementById('add-btn'),
  removeLastBtn: document.getElementById('remove-last-btn'),
  clearBtn: document.getElementById('clear-btn'),
  errorMsg: document.getElementById('error-msg'),
  numbersList: document.getElementById('numbers-list'),
  statCount: document.getElementById('stat-count'),
  statSum: document.getElementById('stat-sum'),
  statAverage: document.getElementById('stat-average'),
  statMin: document.getElementById('stat-min'),
  statMax: document.getElementById('stat-max')
};

/* =========================================================
   Работа с данными
   ========================================================= */

function addValue(value) {
  values.push(value);
}

function removeLastValue() {
  values.pop();
}

function clearValues() {
  values.length = 0;
}

/**
 * Считает статистику по массиву чисел.
 * Для пустого массива возвращает нули и null для min/max,
 * чтобы интерфейс мог показать прочерк вместо Infinity/NaN.
 */
function getStatistics(numbers) {
  const count = numbers.length;

  if (count === 0) {
    return {
      count: 0,
      sum: 0,
      average: null,
      min: null,
      max: null
    };
  }

  let sum = 0;
  let min = numbers[0];
  let max = numbers[0];

  for (const n of numbers) {
    sum += n;
    if (n < min) min = n;
    if (n > max) max = n;
  }

  return {
    count,
    sum,
    average: sum / count,
    min,
    max
  };
}

/* =========================================================
   Валидация ввода
   ========================================================= */

function showError(message) {
  elements.errorMsg.textContent = message;
  elements.errorMsg.hidden = false;
}

function hideError() {
  elements.errorMsg.textContent = '';
  elements.errorMsg.hidden = true;
}

/**
 * Пытается прочитать число из поля ввода.
 * Возвращает { ok: true, value } или { ok: false }.
 */
function readNumberFromInput() {
  const raw = elements.numberInput.value.trim();

  if (raw === '') {
    return { ok: false, reason: 'Введите число.' };
  }

  const value = Number(raw);

  if (!Number.isFinite(value)) {
    return { ok: false, reason: 'Это не число. Попробуйте ещё раз.' };
  }

  return { ok: true, value };
}

/* =========================================================
   Отрисовка
   ========================================================= */

function renderNumbers() {
  elements.numbersList.innerHTML = '';

  if (values.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'numbers-list__empty';
    empty.textContent = 'Пока нет ни одного числа.';
    elements.numbersList.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  values.forEach((value, index) => {
    const li = document.createElement('li');
    li.className = 'numbers-list__item';
    li.textContent = `${index + 1}. ${value}`;
    fragment.appendChild(li);
  });

  elements.numbersList.appendChild(fragment);
}

function renderStats() {
  const stats = getStatistics(values);

  elements.statCount.textContent = String(stats.count);
  elements.statSum.textContent = String(stats.sum);

  elements.statAverage.textContent =
    stats.average === null ? '—' : formatNumber(stats.average);

  elements.statMin.textContent =
    stats.min === null ? '—' : String(stats.min);

  elements.statMax.textContent =
    stats.max === null ? '—' : String(stats.max);
}

function formatNumber(value) {
  // Оставляем разумное количество знаков после запятой
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/\.?0+$/, '');
}

function render() {
  renderNumbers();
  renderStats();

  // кнопки, зависящие от состояния массива
  const isEmpty = values.length === 0;
  elements.removeLastBtn.disabled = isEmpty;
  elements.clearBtn.disabled = isEmpty;
}

/* =========================================================
   Обработчики
   ========================================================= */

function handleAdd() {
  hideError();

  const result = readNumberFromInput();

  if (!result.ok) {
    showError(result.reason);
    return;
  }

  addValue(result.value);
  elements.numberInput.value = '';
  elements.numberInput.focus();
  render();
}

function handleRemoveLast() {
  hideError();
  removeLastValue();
  render();
}

function handleClear() {
  hideError();
  clearValues();
  elements.numberInput.value = '';
  render();
}

/* =========================================================
   Подписка на события
   ========================================================= */

elements.addBtn.addEventListener('click', handleAdd);

elements.numberInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleAdd();
  }
});

elements.removeLastBtn.addEventListener('click', handleRemoveLast);
elements.clearBtn.addEventListener('click', handleClear);

/* =========================================================
   Старт
   ========================================================= */

render();