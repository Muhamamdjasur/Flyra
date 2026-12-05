/** adds sample flights for development: npm run seed **/
import dotenv from "dotenv";
dotenv.config();
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import FlightModel from "../schema/Flight.model";
import { FlightClass, FlightCollection, FlightStatus } from "../libs/enums/flight.enum";

const HOUR = 60 * 60 * 1000;
const DESTINATIONS = path.join(__dirname, "../public/img/destinations");

/** "Tashkent" => "img/destinations/tashkent.svg" (if the picture exists) **/
const destinationImage = (city: string): string => {
    const file = `${city.trim().toLowerCase()}.svg`;
    return fs.existsSync(path.join(DESTINATIONS, file))
        ? `img/destinations/${file}`
        : "img/flight.svg";
};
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

    let added = 0;
    for (const [index, [airline, number, from, to, collection, hours, price]] of routes.entries()) {
        // skip a sample flight only if it is already visible on the site
        const exist = await FlightModel.exists({
            flightNumber: number,
            flightStatus: FlightStatus.PROCESS,
            departureAt: { $gt: new Date() },
        });
        if (exist) continue;

        const departureAt = new Date(Date.now() + (index + 3) * DAY);
        departureAt.setUTCMinutes(0, 0, 0);
        await FlightModel.create({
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
            flightImages: [destinationImage(to)],
        });
        added++;
    }
    console.log(added ? `${added} sample flights added.` : "Sample flights are already added, nothing added.");

    // old sample flights get the destination picture too
    const oldFlights = await FlightModel.find({ flightImages: ["img/flight.svg"] }).exec();
    let updated = 0;
    for (const flight of oldFlights) {
        const image = destinationImage(flight.flightTo as string);
        if (image === "img/flight.svg") continue;
        await FlightModel.updateOne({ _id: flight._id }, { flightImages: [image] }).exec();
        updated++;
    }
    if (updated) console.log(`${updated} flights got a destination picture.`);

    await mongoose.disconnect();
}

seed().catch(async (err) => {
    console.log("Error, seed:", err);
    await mongoose.disconnect();
    process.exit(1);
});
