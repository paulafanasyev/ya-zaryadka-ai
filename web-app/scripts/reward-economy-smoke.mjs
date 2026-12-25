import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const E = require("../assets/pico/economy.js");
const C = require("../core.js");

assert.equal(E.DEFAULT_RATE, 1, "fixed reward rate must be one ruble per Heart");
assert.equal(E.clampRate(5), 1, "legacy saved rates must normalize to 1:1");
assert.equal(E.clampRate(100), 1);
assert.equal(E.heartsFor(450, 5), 450, "450 RUB must cost 450 Hearts even with a legacy rate");
assert.equal(E.rubFor(450, 5), 450, "450 Hearts must equal 450 RUB");
assert.equal(E.heartsFor(1, 1), 1);
assert.equal(E.rubFor(1, 1), 1);

const legacyState = C.sanitize({ hearts: 0, lightning: 3, settings: { exchangeRate: 5 } });
assert.equal(legacyState.settings.exchangeRate, 1, "legacy lightning exchange rates must normalize to 1:1");
const exchanged = C.exchangeLightning(legacyState, 2);
assert.equal(exchanged.hearts, 2, "two Lightnings must become two Hearts");
assert.equal(exchanged.lightning, 1);


const cinema = E.CATALOG.find((item) => item.id === "cinema");
const theatre = E.CATALOG.find((item) => item.id === "theatre");
const museum = E.CATALOG.find((item) => item.id === "museum");
assert.ok(cinema && theatre && museum, "cinema, theatre and museum rewards must exist");
assert.equal(E.priceStatus(cinema), "indicative", "Afisha prices must not be misrepresented as live");
assert.ok(E.buyLinks(cinema).some(([name, url]) => name === "Яндекс Афиша" && url.startsWith("https://afisha.yandex.ru/")));
assert.ok(E.buyLinks(theatre).some(([name]) => name === "Яндекс Афиша"));

const product = E.CATALOG.find((item) => item.id === "ball");
assert.ok(E.buyLinks(product).some(([name, url]) => name === "Яндекс Маркет" && url.startsWith("https://market.yandex.ru/search?text=")));
assert.equal(E.priceSource(product), "Яндекс Маркет");
console.log("Reward economy smoke: PASS");
