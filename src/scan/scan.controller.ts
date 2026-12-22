import type {RequestHandler} from "express";
import {StatusCode} from "../shared/http/status-codes.js";
import {scanDto} from "./dto/scan.dto.js";
import {toScanResponse} from "./dto/scan-response.dto.js";
import type {ScanService} from "./scan.service.js";

export class ScanController {
    constructor(private readonly service: ScanService) {}

    scan: RequestHandler = async (req, res) => {
        const dto = scanDto.parse(req.body);
        const result = await this.service.scan(dto, req.user!);

        res.status(StatusCode.OK).json(toScanResponse(result));
    };
}
