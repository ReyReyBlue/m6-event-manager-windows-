import {Router} from "express";
import {db} from "../db/index.js";
import {UserController} from "./user.controller.js";
import {UserRepository} from "./user.repository.js";
import {UserService} from "./user.service.js";
import {requireAuth, requireRole} from "../auth/require-auth.middleware.js";

export const userRepository = new UserRepository(db);
const userService = new UserService(userRepository);
const userController = new UserController(userService);

export const userRouter = Router();

userRouter.use(requireAuth, requireRole("admin"));

userRouter.get("/", userController.findAll);
userRouter.patch("/:id/role", userController.changeRole);
