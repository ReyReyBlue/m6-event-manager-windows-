import express from "express";
import helmet from "helmet";
import cors from "cors";
import {toNodeHandler} from "better-auth/node";
import {auth} from "./auth/auth.js";
import {allowedOrigins} from "./shared/security/allowed-origins.js";
import {apiLimiter} from "./shared/security/rate-limit.middleware.js";
import {originCheck} from "./shared/security/origin-check.middleware.js";
import {meRouter} from "./auth/me.routes.js";
import {errorHandler} from "./shared/http/error.middleware.js";
import {eventRouter, publicEventRouter} from "./event/event.routes.js";
import {publicTicketTypeRouter, ticketTypeRouter} from "./ticket-type/ticket-type.routes.js";
import {orderRouter} from "./order/order.routes.js";
import {paymentRouter} from "./payment/payment.routes.js";
import {ticketRouter} from "./ticket/ticket.routes.js";
import {userRouter} from "./user/user.routes.js";
import {eventStaffRouter} from "./event-staff/event-staff.routes.js";
import {scanRouter} from "./scan/scan.routes.js";
import {docsRouter} from "./shared/openapi/docs.routes.js";
import {requestContextMiddleware, requestLogger} from "./shared/logging/request-logger.middleware.js";

const app = express();
app.use(requestLogger);
app.use(requestContextMiddleware);
app.use(helmet());
app.use(cors({origin: allowedOrigins, credentials: true}));

app.all("/api/auth/*splat", toNodeHandler(auth));
app.use("/api/payments", paymentRouter);

app.use("/api", apiLimiter, originCheck);
app.use(express.json({limit: "10kb"}));
app.use("/api", docsRouter);

app.use("/api", meRouter);
app.use("/api/public/events/:eventId/ticket-types", publicTicketTypeRouter);
app.use("/api/public/events", publicEventRouter);
app.use("/api/events/:eventId/ticket-types", ticketTypeRouter);
app.use("/api/events/:eventId/staff", eventStaffRouter);
app.use("/api/events", eventRouter);
app.use("/api/orders", orderRouter);
app.use("/api/tickets", ticketRouter);
app.use("/api/scan", scanRouter);
app.use("/api/admin/users", userRouter);

app.use(express.static("public"));
app.use(errorHandler);

export default app;
