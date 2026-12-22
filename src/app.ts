import express from "express";
import {toNodeHandler} from "better-auth/node";
import {auth} from "./auth/auth.js";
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

const app = express();

app.all("/api/auth/*splat", toNodeHandler(auth));
app.use("/api/payments", paymentRouter);

app.use(express.json());

app.use("/api", meRouter);
app.use("/api/events/:eventId/ticket-types", publicTicketTypeRouter);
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
