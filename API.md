# Flyra API (for flyra-react)

Server: `http://localhost:3003`. Auth routes need the `accessToken` cookie (`withCredentials: true`).
Errors look like `{ "code": 400, "message": "..." }`.
Image URL: `${serverApi}/${path}`, or the path itself when it starts with `https://` (sample photos from Unsplash).

## Member

| Method | URL | Auth | Body |
|---|---|---|---|
| GET | /member/agency | | |
| POST | /member/signup | | memberNick, memberPhone, memberPassword |
| POST | /member/login | | memberNick, memberPassword |
| POST | /member/logout | yes | |
| GET | /member/detail | yes | |
| POST | /member/update | yes | FormData: memberNick, memberPhone, memberAddress, memberDesc, memberImage |
| GET | /member/top-users | | |

signup and login return `{ member, accessToken }`.

## Flight

| Method | URL | Notes |
|---|---|---|
| GET | /flight/all | query below |
| GET | /flight/cities | `{ from: [], to: [] }` for the search form |
| GET | /flight/:id | counts a view for a logged in member |

Query: `page`, `limit`, `order` (createdAt, flightViews, flightPrice, departureAt),
`flightCollection` (DOMESTIC, INTERNATIONAL), `flightClass` (ECONOMY, BUSINESS, FIRST),
`flightFrom`, `flightTo`, `date` (YYYY-MM-DD, Korea time), `search`.

## Booking

| Method | URL | Auth | Body / query |
|---|---|---|---|
| POST | /booking/create | yes | `[{ flightId, itemQuantity }]` (max 9 per flight) |
| GET | /booking/all | yes | page, limit, bookingStatus |
| POST | /booking/update | yes | bookingId, bookingStatus |

Status flow: PAUSE (not paid) -> PROCESS (paid) -> FINISH (after departure).
PAUSE or PROCESS -> DELETE (cancel). A paid booking can be cancelled only before departure.

`/booking/all` returns each booking with `tickets` and `flightData`.

## Burak -> Flyra

| Burak | Flyra |
|---|---|
| Restaurant | Agency |
| Product | Flight |
| productLeftCount | flightLeftSeats |
| Order / OrderItem | Booking / Ticket |
| orderDelivery | bookingFee |
| orderId | bookingId |
| productId | flightId |
