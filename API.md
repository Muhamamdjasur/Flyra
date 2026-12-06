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
| POST | /flight/like/:id | auth: like <=> unlike, returns the flight with `flightLikes` |
| GET | /flight/liked | auth: saved (liked) flights, the last liked first |

Query: `page`, `limit`, `order` (createdAt, flightViews, flightLikes, flightPrice, departureAt),
`flightCollection` (DOMESTIC, INTERNATIONAL), `flightClass` (ECONOMY, BUSINESS, FIRST),
`flightFrom`, `flightTo`, `date` (YYYY-MM-DD, Korea time), `search`.

## Booking

| Method | URL | Auth | Body / query |
|---|---|---|---|
| POST | /booking/create | yes | see below |
| GET | /booking/all | yes | page, limit, bookingStatus |
| GET | /booking/:id | yes | one booking with tickets and flights |
| POST | /booking/pay | yes | bookingId, paymentMethod |
| POST | /booking/update | yes | bookingId, bookingStatus (DELETE or FINISH) |

Create body:

```json
{
  "contactEmail": "me@mail.com",
  "contactPhone": "+82 10 1234 5678",
  "items": [
    {
      "flightId": "...",
      "itemQuantity": 1,
      "passengers": [
        {
          "firstName": "JASUR",
          "lastName": "MUHAMMADJONOV",
          "gender": "MALE",
          "birthDate": "1999-05-01",
          "nationality": "Uzbekistan",
          "passportNumber": "AA1234567",
          "passportExpiry": "2030-01-01"
        }
      ]
    }
  ]
}
```

Rules:
- one passenger for every ticket, max 9 tickets per flight
- names in Latin letters, passport 6-9 letters or digits
- passport valid on the flight day; international flights: 6 more months
- at least one passenger on each flight is 18 or older
- one passport only once on a flight (also in other active bookings)

Payment (demo, no money is taken): `paymentMethod` is TOSS, KAKAOPAY, UZCARD, HUMO, VISA or MASTERCARD.
Card numbers are checked only in the frontend and are never sent to the backend.

Refund when a paid booking is cancelled: more than 24 hours before the first flight =>
all ticket money, less => half. The service fee is not returned (`refundAmount`).

Status flow: PAUSE (not paid) -> PROCESS (paid, only `/booking/pay`) -> FINISH (after departure).
PAUSE or PROCESS -> DELETE (cancel). A paid booking can be cancelled only before departure.
An unpaid booking is cancelled automatically after 30 minutes (`paymentDeadline`), seats come back.
After payment every passenger gets a ticket number: `FL7K2Q-01`.

`/booking/all` returns each booking with `bookingCode`, `paymentDeadline`, `tickets` (with `passengers`) and `flightData`.

Admin: `/admin/booking/all` shows the last 100 bookings with passengers.

Admin flights (`/admin/flight/all`): create, edit (`/admin/flight/edit/:id`), delete (`/admin/flight/delete/:id`), status.
- a flight with active bookings can not be deleted, and its route and time can not be changed
- a flight with only old bookings is hidden (status DELETE), a flight without bookings is removed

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
