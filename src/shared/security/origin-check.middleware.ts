import type {RequestHandler} from "express";
import {StatusCode} from "../http/status-codes.js";
import {allowedOrigins} from "./allowed-origins.js";

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

export const originCheck: RequestHandler = (req, res, next) => {
    const origin = req.header("origin");

    if (SAFE_METHODS.includes(req.method) || !origin || allowedOrigins.includes(origin)) {
        next();
        return;
    }

    res.status(StatusCode.FORBIDDEN).json({error: "Päring teiselt aadressilt ei ole lubatud"});
};
