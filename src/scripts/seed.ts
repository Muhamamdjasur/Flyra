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

/** free photos from Unsplash (Unsplash License), shown straight from images.unsplash.com **/
const unsplash = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;
const DESTINATION_PHOTOS: Record<string, string> = {
    tashkent: unsplash("photo-1622030797403-fa221ce5d208"),
    samarkand: unsplash("photo-1787472259744-be2c02928b87"),
    tokyo: unsplash("photo-1513407030348-c983a97b98d8"),
    jeju: unsplash("photo-1616798249081-30877e213b16"),
    seoul: unsplash("photo-1724416823399-a4ca50ebfe62"),
    busan: unsplash("photo-1541055575455-df3a497caa48"),
};

/**
 * "Tashkent" => picture for the flight, in this order:
 * 1. your own photo in public/img/destinations (tashkent.jpg, .jpeg, .png, .webp)
 * 2. Unsplash photo
 * 3. svg drawing
 */
const destinationImage = (city: string): string => {
    const name = city.trim().toLowerCase();
    const exist = (file: string) => fs.existsSync(path.join(DESTINATIONS, file));

    for (const ext of ["jpg", "jpeg", "png", "webp"])
        if (exist(`${name}.${ext}`)) return `img/destinations/${name}.${ext}`;
    if (DESTINATION_PHOTOS[name]) return DESTINATION_PHOTOS[name];
    if (exist(`${name}.svg`)) return `img/destinations/${name}.svg`;
    return "img/flight.svg";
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

    // flights with a sample picture get the best destination picture (a new photo too)
    const oldFlights = await FlightModel.find({
        $or: [
            { flightImages: ["img/flight.svg"] },
            { flightImages: { $regex: "^img/destinations/" } },
            { flightImages: { $regex: "^https://images.unsplash.com/" } },
        ],
    }).exec();
    let updated = 0;
    for (const flight of oldFlights) {
        const image = destinationImage(flight.flightTo as string);
        if (flight.flightImages[0] === image) continue;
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
