import path from "path";
import fs from "fs";
import multer from "multer";
import { v4 } from "uuid";
import Errors, { HttpCode, Message } from "../Errors";

/** MULTER IMAGE UPLOADER **/

function getTargetImageStorage(address: string) {
    return multer.diskStorage({
        destination: function (req, file, cb) {
            const folder = `./uploads/${address}`;
            fs.mkdirSync(folder, { recursive: true });
            cb(null, folder);
        },

        filename: function (req, file, cb) {
            const extension = path.parse(file.originalname).ext.toLowerCase();
            const random_name = v4() + extension;

            cb(null, random_name);
        },
    });
}

const makeUploader = (address: string) => {
    const storage = getTargetImageStorage(address);

    return multer({
        storage: storage,
        limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
        fileFilter: function (req, file, cb) {
            const extension = path.extname(file.originalname).toLowerCase();
            if ([".jpg", ".jpeg", ".png"].includes(extension)) cb(null, true);
            else cb(new Errors(HttpCode.BAD_REQUEST, Message.ONLY_IMAGES));
        },
    });
};

export default makeUploader;
