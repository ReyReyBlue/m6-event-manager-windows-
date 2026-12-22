import type {ErrorRequestHandler} from "express";
import z from "zod";
import {HttpError} from "../errors/http.errors.js";
import {StatusCode} from "./status-codes.js";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    if (err instanceof z.ZodError) {
        res.status(StatusCode.BAD_REQUEST).json({
            error: "Vigane päring",
            details: z.flattenError(err).fieldErrors,
        });
        return;
    }

    if (err instanceof SyntaxError && "body" in err) {
        res.status(StatusCode.BAD_REQUEST).json({error: "Vigane JSON"});
        return;
    }

    if (err.type === "entity.too.large") {
        res.status(StatusCode.PAYLOAD_TOO_LARGE).json({error: "Päringu keha on liiga suur"});
        return;
    }

    if (err.cause?.code === "23505") {
        res.status(StatusCode.CONFLICT).json({error: "Konflikt andmete praeguse olekuga"});
        return;
    }

    if (err instanceof HttpError) {
        res.status(err.statusCode).json({error: err.message});
        return;
    }

    // oxlint-disable-next-line no-console -- asendub logijaga (#44)
    console.error(err);
    res.status(StatusCode.INTERNAL_SERVER_ERROR).json({error: "Serveri viga"});
};
