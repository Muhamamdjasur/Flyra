/** adds sample flights for development: npm run seed **/
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import FlightModel from "../schema/Flight.model";
import { FlightClass, FlightCollection, FlightStatus } from "../libs/enums/flight.enum";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const routes = [
    ["Korean Air", "KE941", "Seoul", "Tashkent", FlightCollection.INTERNATIONAL, 7, 520],
    ["Uzbekistan Airways", "HY512", "Tashkent", "Seoul", FlightCollection.INTERNATIONAL, 7, 480],
    ["Asiana Airlines", "OZ102", "Seoul", "Tokyo", FlightCollection.INTERNATIONAL, 2, 210],
    ["Jeju Air", "7C115", "Seoul", "Jeju", FlightCollection.DOMESTIC, 1, 60],
    ["Jin Air", "LJ562", "Busan", "Jeju", FlightCollection.DOMESTIC, 1, 55],
    ["Uzbekistan Airways", "HY051", "Tashkent", "Samarkand", FlightCollection.DOMESTIC, 1, 40],
] as const;

async function seed() {
    await mongoose.connect(process.env.MONGO_URL as string, {});

    // only sample flights are checked, flights added from the admin panel do not matter
    const exist = await FlightModel.countDocuments({
        flightNumber: { $in: routes.map((route) => route[1]) },
        departureAt: { $gt: new Date() },
    });
    if (exist) console.log(`Sample flights are already added (${exist}), nothing added.`);
    else {
        const flights = routes.map(([airline, number, from, to, collection, hours, price], index) => {
            const departureAt = new Date(Date.now() + (index + 3) * DAY);
            departureAt.setUTCMinutes(0, 0, 0);
            return {
                flightStatus: FlightStatus.PROCESS,
                flightCollection: collection,
                flightNumber: number,
                flightAirline: airline,
                flightFrom: from,
                flightTo: to,
                departureAt,
                arrivalAt: new Date(departureAt.getTime() + hours * HOUR),
                flightClass: FlightClass.ECONOMY,
                flightBaggage: 23,
                flightPrice: price,
                flightLeftSeats: 50,
                flightDesc: `${from} - ${to} flight with ${airline}`,
                flightImages: ["img/flight.svg"],
            };
        });
        await FlightModel.insertMany(flights);
        console.log(`${flights.length} flights added.`);
    }

    await mongoose.disconnect();
}

seed().catch(async (err) => {
    console.log("Error, seed:", err);
    await mongoose.disconnect();
    process.exit(1);
});
