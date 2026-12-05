/* Сезонный календарь контента (п.4 плана max-bot-features-7-2026-12-05).
   Чистая логика без DOM: выбор тем по дате + погодные правила.
   Источник данных — статичный max-app/season.json (собран из
   copywriter/season-map.md); погода — Open-Meteo без ключа.
   Работает и в браузере (window.Season), и в Node (module.exports) —
   тесты в max-app/tests/season.test.js грузят этот файл напрямую.
   Температуру в текст поста НЕ пишем: погода — только подсказка для
   темы, не факт для поста. */
(function (root) {
  'use strict';

  var TIMEZONE = 'Asia/Irkutsk';
  var LATITUDE = 51.83;   // Улан-Удэ
  var LONGITUDE = 107.58;
  var HEAT_THRESHOLD_C = 28;  // жара: все 3 дня прогноза max >= +28
  var COLD_THRESHOLD_C = -25; // морозы: все 3 дня прогноза min <= -25
  var FORECAST_DAYS = 3;

  // URL прогноза: текущая температура + max/min на 3 дня.
  // Проверено живым 2026-12-06: API отдаёт current.temperature_2m и
  // daily.temperature_2m_max/min; forecast_days=3 ограничивает daily
  // ровно тремя днями (по умолчанию было бы 7).
  function openMeteoUrl() {
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + LATITUDE +
      '&longitude=' + LONGITUDE + '&current=temperature_2m' +
      '&daily=temperature_2m_max,temperature_2m_min' +
      '&timezone=Asia/Irkutsk&forecast_days=' + FORECAST_DAYS;
  }

  // Месяц 1..12 для даты — по Asia/Irkutsk, а не по часовому поясу
  // устройства (Юрий во Флориде, компания в Улан-Удэ).
  function monthNumber(date, timeZone) {
    var tz = timeZone || TIMEZONE;
    var month = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, month: 'numeric'
    }).format(date);
    return Number(month);
  }

  // Запись месяца из season.json (или null, если месяца нет в данных).
  function entryForMonth(data, month) {
    if (!data || !Array.isArray(data.months)) return null;
    for (var i = 0; i < data.months.length; i++) {
      if (data.months[i].month === month) return data.months[i];
    }
    return null;
  }

  // Сырой ответ Open-Meteo -> {current, max[3], min[3]} или null,
  // если данных не хватает (битый ответ = «нет данных», не ошибка).
  function parseOpenMeteo(data) {
    if (!data || !data.daily) return null;
    var d = data.daily;
    if (!Array.isArray(d.temperature_2m_max) ||
        !Array.isArray(d.temperature_2m_min)) return null;
    var max = numericFirst(d.temperature_2m_max, FORECAST_DAYS);
    var min = numericFirst(d.temperature_2m_min, FORECAST_DAYS);
    if (max.length < FORECAST_DAYS || min.length < FORECAST_DAYS) return null;
    var current = (data.current &&
      typeof data.current.temperature_2m === 'number')
      ? data.current.temperature_2m : null;
    return { current: current, max: max, min: min };
  }

  function numericFirst(arr, n) {
    var out = [];
    for (var i = 0; i < arr.length && out.length < n; i++) {
      if (typeof arr[i] === 'number' && isFinite(arr[i])) out.push(arr[i]);
    }
    return out;
  }

  // Погодное состояние по прогнозу {current, max[3], min[3]}:
  // 'heat' | 'cold' | 'crossover' | 'none'.
  // Приоритет: жара > морозы > межсезонье. Нет данных -> 'none'
  // (подсказки просто нет, месячные чипы остаются).
  function weatherKind(forecast) {
    if (!forecast) return 'none';
    var max = forecast.max, min = forecast.min;
    if (!Array.isArray(max) || !Array.isArray(min)) return 'none';
    if (max.length < FORECAST_DAYS || min.length < FORECAST_DAYS) return 'none';
    var max3 = max.slice(0, FORECAST_DAYS);
    var min3 = min.slice(0, FORECAST_DAYS);
    var allHeat = max3.every(function (t) { return t >= HEAT_THRESHOLD_C; });
    if (allHeat) return 'heat';
    var allCold = min3.every(function (t) { return t <= COLD_THRESHOLD_C; });
    if (allCold) return 'cold';
    // Переход через 0 °C: max или min меняют знак внутри 3 дней.
    var maxAbove = false, maxBelow = false;
    var minAbove = false, minBelow = false;
    max3.forEach(function (t) { if (t > 0) maxAbove = true; else maxBelow = true; });
    min3.forEach(function (t) { if (t >= 0) minAbove = true; else minBelow = true; });
    if ((maxAbove && maxBelow) || (minAbove && minBelow)) return 'crossover';
    return 'none';
  }

  function weatherEmoji(kind) {
    if (kind === 'heat') return '☀️';
    if (kind === 'cold') return '❄️';
    if (kind === 'crossover') return '🌡️';
    return '';
  }

  // Чипы для конструктора: темы месяца + (если есть погодная подсказка)
  // одна погодная тема. Не больше 4 чипов всего.
  // Возвращает [{text, kind: 'month'|'weather'}].
  function chipsFor(data, month, kind) {
    var entry = entryForMonth(data, month);
    var monthTopics = (entry && Array.isArray(entry.topics)) ? entry.topics : [];
    var weatherTopics = [];
    if (data && data.weather && data.weather[kind] &&
        Array.isArray(data.weather[kind].topics)) {
      weatherTopics = data.weather[kind].topics;
    }
    var monthCount = weatherTopics.length ? 3 : 4;
    var chips = monthTopics.slice(0, monthCount).map(function (t) {
      return { text: t.text, kind: 'month' };
    });
    if (weatherTopics.length) {
      chips.push({ text: weatherTopics[0].text, kind: 'weather' });
    }
    return chips.slice(0, 4);
  }

  var Season = {
    TIMEZONE: TIMEZONE,
    HEAT_THRESHOLD_C: HEAT_THRESHOLD_C,
    COLD_THRESHOLD_C: COLD_THRESHOLD_C,
    FORECAST_DAYS: FORECAST_DAYS,
    openMeteoUrl: openMeteoUrl,
    monthNumber: monthNumber,
    entryForMonth: entryForMonth,
    parseOpenMeteo: parseOpenMeteo,
    weatherKind: weatherKind,
    weatherEmoji: weatherEmoji,
    chipsFor: chipsFor
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Season;
  }
  root.Season = Season;
})(typeof window !== 'undefined' ? window : globalThis);
