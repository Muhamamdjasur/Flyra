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

    const created = await api.post("/booking/create", [{ flightId: flight._id, itemQuantity: 2, itemPrice: 0 }], auth);
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.data.bookingTotal - created.data.bookingFee, flight.flightPrice * 2);
    assert.strictEqual((await api.get(`/flight/${flight._id}`)).data.flightLeftSeats, flight.flightLeftSeats - 2);
    console.log("OK booking, price from database, seats decreased");

    const update = (bookingStatus: string) =>
        api.post("/booking/update", { bookingId: created.data._id, bookingStatus }, auth);
    assert.strictEqual((await update("FINISH")).status, 400);
    assert.strictEqual((await update("PROCESS")).status, 200);
    assert.strictEqual((await api.get("/member/detail", auth)).data.memberPoints, 1);
    const mine = await api.get("/booking/all?page=1&limit=5&bookingStatus=PROCESS", auth);
    assert.strictEqual(mine.data[0].tickets.length, 1);
    assert.strictEqual(mine.data[0].flightData[0]._id, flight._id);
    console.log("OK payment, point, my bookings");

    assert.strictEqual((await update("DELETE")).status, 200);
    assert.strictEqual((await api.get(`/flight/${flight._id}`)).data.flightLeftSeats, flight.flightLeftSeats);
    assert.strictEqual((await api.get("/member/detail", auth)).data.memberPoints, 0);
    console.log("OK cancel, seats and point returned");

    console.log("\nALL CHECKS PASSED");
}

smoke().catch((err) => {
    console.log("SMOKE FAILED:", err.message || err.code || err);
    process.exit(1);
});
