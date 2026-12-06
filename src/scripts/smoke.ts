/**
 * checks the whole API against a running server: npm run smoke
 * it creates one test user and one cancelled booking in your database
 */
import dotenv from "dotenv";
dotenv.config();
import assert from "assert";
import axios from "axios";

const url = `http://127.0.0.1:${process.env.PORT ?? 3003}`;

async function smoke() {
    const stamp = Date.now();
    const api = axios.create({ baseURL: url, validateStatus: () => true });

    try {
        await api.get("/admin");
    } catch (err) {
        throw new Error(`Server is not running on ${url}. Start it first: npm run start:dev`);
    }

    const signup = await api.post("/member/signup", {
        memberNick: `test${stamp}`,
        memberPhone: `${stamp}`,
        memberPassword: "test-password",
        memberType: "AGENCY",
    });
    assert.strictEqual(signup.status, 201, `signup: ${JSON.stringify(signup.data)}`);
    assert.strictEqual(signup.data.member.memberType, "USER");
    const auth = { headers: { Cookie: `accessToken=${signup.data.accessToken}` } };
    console.log("OK signup");

    const list = await api.get("/flight/all?order=flightPrice&page=1&limit=5");
    assert.strictEqual(list.status, 200);
    assert.ok(list.data.length, "no flights: run `npm run seed` first");
    const flight = list.data[0];
    console.log("OK flight list");

    assert.strictEqual((await api.get("/flight/cities")).status, 200);
    const viewed = await api.get(`/flight/${flight._id}`, auth);
    assert.strictEqual(viewed.data.flightViews, flight.flightViews + 1);
    console.log("OK cities and view count");

    assert.strictEqual((await api.post(`/flight/like/${flight._id}`)).status, 401);
    const liked = await api.post(`/flight/like/${flight._id}`, {}, auth);
    assert.strictEqual(liked.data.flightLikes, (flight.flightLikes ?? 0) + 1);
    assert.strictEqual((await api.get("/flight/liked", auth)).data[0]._id, flight._id);
    const unliked = await api.post(`/flight/like/${flight._id}`, {}, auth);
    assert.strictEqual(unliked.data.flightLikes, flight.flightLikes ?? 0);
    assert.strictEqual((await api.get("/flight/liked", auth)).data.length, 0);
    console.log("OK like, saved flights, unlike");

    const passenger = (firstName: string, passportNumber: string) => ({
        firstName,
        lastName: "Tester",
        gender: "MALE",
        birthDate: "1995-01-15",
        nationality: "Uzbekistan",
        passportNumber: `${passportNumber}${String(stamp).slice(-5)}`,
        passportExpiry: "2035-01-01",
    });
    const booking = (passengers: any[], quantity = passengers.length) => ({
        contactEmail: "test@flyra.dev",
        contactPhone: "+82 10 1234 5678",
        items: [{ flightId: flight._id, itemQuantity: quantity, itemPrice: 0, passengers }],
    });

    const noPassenger = await api.post("/booking/create", booking([passenger("Ali", "AA")], 2), auth);
    assert.strictEqual(noPassenger.status, 400);
    const badPassport = await api.post("/booking/create", booking([{ ...passenger("Ali", "AA"), passportExpiry: "2020-01-01" }]), auth);
    assert.strictEqual(badPassport.status, 400);
    console.log("OK wrong passenger details are rejected");

    const created = await api.post("/booking/create", booking([passenger("Ali", "AA"), passenger("Vali", "AB")]), auth);
    assert.strictEqual(created.status, 201, `create: ${JSON.stringify(created.data)}`);
    assert.match(created.data.bookingCode, /^FL[A-Z2-9]{4}$/);
    assert.ok(new Date(created.data.paymentDeadline) > new Date());
    assert.strictEqual(created.data.bookingTotal - created.data.bookingFee, flight.flightPrice * 2);
    assert.strictEqual((await api.get(`/flight/${flight._id}`)).data.flightLeftSeats, flight.flightLeftSeats - 2);
    console.log("OK booking, PNR, price from database, seats decreased");

    const twice = await api.post("/booking/create", booking([passenger("Ali", "AA")]), auth);
    assert.strictEqual(twice.status, 400);
    console.log("OK one passport can not be booked twice on a flight");

    const update = (bookingStatus: string) =>
        api.post("/booking/update", { bookingId: created.data._id, bookingStatus }, auth);
    assert.strictEqual((await update("FINISH")).status, 400);
    assert.strictEqual((await update("PROCESS")).status, 400); // only by /booking/pay
    const pay = (paymentMethod: string) =>
        api.post("/booking/pay", { bookingId: created.data._id, paymentMethod }, auth);
    assert.strictEqual((await pay("BITCOIN")).status, 400);
    const paid = await pay("UZCARD");
    assert.strictEqual(paid.status, 200, `pay: ${JSON.stringify(paid.data)}`);
    assert.strictEqual(paid.data.paymentMethod, "UZCARD");
    assert.strictEqual((await pay("UZCARD")).status, 400);
    assert.strictEqual((await api.get(`/booking/${created.data._id}`, auth)).data.bookingStatus, "PROCESS");
    assert.strictEqual((await api.get("/member/detail", auth)).data.memberPoints, 1);
    const mine = await api.get("/booking/all?page=1&limit=5&bookingStatus=PROCESS", auth);
    assert.strictEqual(mine.data[0].tickets.length, 1);
    assert.strictEqual(mine.data[0].flightData[0]._id, flight._id);
    const numbers = mine.data[0].tickets[0].passengers.map((ele: any) => ele.ticketNumber);
    assert.deepStrictEqual(numbers, [`${created.data.bookingCode}-01`, `${created.data.bookingCode}-02`]);
    console.log("OK payment (Uzcard), e-tickets, point, my bookings");

    const cancelled = await update("DELETE");
    assert.strictEqual(cancelled.status, 200);
    // the flight is days away: all ticket money back, the service fee is not
    assert.strictEqual(cancelled.data.refundAmount, created.data.bookingTotal - created.data.bookingFee);
    assert.strictEqual((await api.get(`/flight/${flight._id}`)).data.flightLeftSeats, flight.flightLeftSeats);
    assert.strictEqual((await api.get("/member/detail", auth)).data.memberPoints, 0);
    console.log("OK cancel, refund, seats and point returned");

    console.log("\nALL CHECKS PASSED");
}

smoke().catch((err) => {
    console.log("SMOKE FAILED:", err.message || err.code || err);
    process.exit(1);
});
