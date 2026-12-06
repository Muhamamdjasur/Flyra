import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import app from "./app";
import BookingService from "./models/Booking.service";

mongoose
    .connect(process.env.MONGO_URL as string, {})
    .then((data) => {
        console.log("MongoDB connected successfully");
        const PORT = process.env.PORT ?? 3003;
        app.listen(PORT, function () {
            console.info(`The server is running successfully on port: ${PORT}`);
            console.info(`Admin project on http://localhost:${PORT}/admin \n`);
        });

        // unpaid bookings after the payment deadline are cancelled every minute
        const bookingService = new BookingService();
        setInterval(() => {
            bookingService
                .cancelExpiredBookings()
                .catch((err) => console.log("Error, cancelExpiredBookings:", err));
        }, 60 * 1000);
    })
    .catch((err) => console.log("ERROR with MongoDB connection", err));
