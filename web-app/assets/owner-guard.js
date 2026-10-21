/*!
 * ЯЗарядка AI. Copyright (c) 2026 Павел Афанасьев (Pavel Afanasev). Все права защищены.
 * Использование, распространение и коммерческое использование без письменного разрешения
 * правообладателя запрещены (ст. 1229, 1259, 1261, 1270 ГК РФ). Лицензия: LICENSE.ru.md.
 * Контакт: Pavel.afanasyev@inbox.ru
 *
 * Если приложение открыто не на официальном адресе и не в мобильном приложении,
 * показываем плашку «Неофициальная копия» со ссылкой на оригинал. Работу приложения
 * это не ломает: ребёнок и родитель просто видят, что это чужая копия.
 * Список официальных адресов см. также в LICENSE.ru.md, раздел 5.
 */
(function () {
  "use strict";
  var OFFICIAL = "https://я-зарядка.рф";
  var ALLOWED = [
    "xn----8sbapnu4bzhe.xn--p1ai",
    "www.xn----8sbapnu4bzhe.xn--p1ai",
    "ya-zaryadka-ai.vercel.app",
    "paulafanasyev.github.io",
    "localhost",
    "127.0.0.1",
  ];
  try {
    var loc = window.location;
    var host = (loc.hostname || "").toLowerCase();
    // Мобильное приложение (Capacitor) и локальный файл: это наши сборки.
    if (loc.protocol === "capacitor:" || loc.protocol === "file:" || window.Capacitor) return;
    if (ALLOWED.indexOf(host) !== -1) return;
    // Тестовые сборки Vercel этого же проекта.
    if (/^ya-zaryadka-ai(-[a-z0-9-]+)?\.vercel\.app$/.test(host)) return;

    var show = function () {
      if (document.getElementById("yz-unofficial")) return;
      var bar = document.createElement("div");
      bar.id = "yz-unofficial";
      bar.setAttribute("role", "alert");
      bar.style.cssText =
        "position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:10px 14px;" +
        "background:#b3261e;color:#fff;font:600 14px/1.35 system-ui,sans-serif;text-align:center;" +
        "box-shadow:0 2px 8px rgba(0,0,0,.25)";
      bar.textContent =
        "Неофициальная копия приложения «ЯЗарядка AI», размещена без разрешения автора. " +
        "Данные ребёнка здесь никто не защищает. Официальная версия: ";
      var a = document.createElement("a");
      a.href = OFFICIAL;
      a.textContent = "я-зарядка.рф";
      a.style.cssText = "color:#fff;text-decoration:underline";
      a.rel = "noopener";
      bar.appendChild(a);
      var c = document.createElement("div");
      c.textContent = "© 2026 Павел Афанасьев. Все права защищены.";
      c.style.cssText = "font-weight:400;font-size:12px;opacity:.9;margin-top:2px";
      bar.appendChild(c);
      document.body.appendChild(bar);
    };
    if (document.body) show();
    else document.addEventListener("DOMContentLoaded", show);
  } catch (e) {
    /* плашка не должна ломать приложение */
  }
})();
