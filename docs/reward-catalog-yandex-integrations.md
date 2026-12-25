# Reward economy and catalogue integrations

## Product rule

- One Heart (❤️) = RUB 1 of internal reward value.
- One Lightning (⚡) = one Heart at exchange; therefore 1 ⚡ = 1 ❤️ = RUB 1.
- Stars, trophies and other visual badges are achievements only; they do not create separate balances or multipliers.
- Points are not money, stored value, a bank account or a cash withdrawal right. They are an internal measure for parent-approved rewards.
- Children participate for free. Any actual purchase is made by the parent/guardian or funded by a confirmed partner reward.
- Existing historical balances and already selected goals must not be silently reduced. New goals use the fixed 1:1 conversion.

## Catalogue data contract

Each offer should store:
- stable id, title, category, age suitability, description and image;
- source provider, canonical product/event URL, external search URL;
- displayed price in RUB, currency, price checked timestamp and availability timestamp;
- price status: `live`, `indicative`, `partner`, or `unavailable`;
- reward cost in Hearts (for paid offers this is the current parent-confirmed RUB price);
- parent approval, inventory/partner stock, terms and delivery requirements.

Do not present a stale or estimated price as a live Yandex price. Show a checked timestamp and open the provider page before the parent confirms an order. If a live price cannot be fetched, show “Проверить цену” and do not claim a live quote.

## Providers and technical constraints

### Yandex Market
- Product discovery / outbound purchase links can open Yandex Market search or the selected product card.
- The documented Yandex Market Partner API is primarily for a seller's own business cabinet: offers, own prices, stock, orders and shipments. It is not a public consumer product-search/price API.
- For automatic catalogue pricing, obtain an approved partner/feed/affiliate data source or a supplier API. Do not scrape pages or expose seller API tokens in the browser.
- Official docs: https://yandex.ru/support/marketplace/ru/tools/api-modules and https://yandex.ru/dev/market/partner-api/doc/ru/reference/prices/getDefaultPrices

### Yandex Afisha / Yandex Tickets
- The public catalogue can link to city/event pages while the user selects city, date, session and seats on Afisha.
- Full event/seat/booking integration requires a partner agreement and credentials. Afisha documents REST/OpenAPI or gRPC/protobuf protocols, test environment, event schedules and ticket purchase.
- Yandex Tickets Agent API can expose available tickets, create bookings/orders and manage ticket status/payment forms/e-tickets, subject to operator agreements.
- Official docs: https://yandex.ru/dev/afisha and https://yandex.ru/dev/tickets/agent
- Ticketing systems already integrated include Intickets, Ticketland, Kassir.ru, Kassy.ru, Bileter, Ticketscloud and others; use an approved ticketing partner if direct Afisha onboarding is not available.

### Yandex Delivery
- Keep all API credentials server-side. The API can calculate delivery price/time, list pickup points, create shipments and retrieve shipment status.
- Requires a Yandex Delivery business cabinet, accepted offer and API token. Documentation notes that production integration testing may require a manager-provided test cabinet; do not send real paid orders during development.
- Official docs: https://dostavka.yandex.ru/integrations/api/

## Application implementation sequence

1. Fixed 1:1 Hearts/RUB conversion and Lightning-to-Heart parity.
2. Keep the existing local catalogue usable offline; external links are an online enhancement.
3. Add source links for Yandex Market products and Yandex Afisha film/theatre events.
4. Add parent confirmation before any reward is purchased or redeemed.
5. Implement server adapters only after partner access, API credentials, city and fulfilment rules are supplied.
6. Verify price freshness, stock, ticket availability, delivery quote, parent approval and order status end-to-end before claiming “fully integrated”.

## Security / child protection

- No payment card collection or direct checkout by children.
- Parent/guardian approves every paid reward and any delivery address.
- Do not store Yandex API tokens in localStorage or frontend bundles.
- Do not send child names, age, chat history or exercise data to commerce providers; send only minimum order fields after parent approval.
- Offline mode must continue to show earned points, selected goals and cached catalogue entries; mark external price/availability as needing refresh.
