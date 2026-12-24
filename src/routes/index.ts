import { Request, Response, Router, NextFunction } from "express";
import * as actions from "../actions";
import * as models from "../models";
import multer from "multer";
import scheduleRoutes from "./schedule";
import os from "os";

const routes = Router();
const upload = multer({ dest: os.tmpdir() });

// App
routes.post("/start-app", async (req: Request, res: Response) => {
	const Action = new actions.AppAction(req, res, true);
	await Action.Action();
});

// Authentication
routes.post("/login-auth", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, false);
	await Action.Action();
});
routes.post("/logout-auth", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, true);
	await Action.Action();
});
routes.post("/verify-auth", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, false);
	await Action.Action();
});
routes.post("/test-auth", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, false);
	await Action.Action();
});
routes.get("/get-settings", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, true);
	await Action.Action();
});
routes.post("/forgot-password", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, false);
	await Action.Action();
});
routes.post("/reset-password", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, false);
	await Action.Action();
});
routes.post("/registeration", async (req: Request, res: Response) => {
	const Action = new actions.AuthAction(req, res, false);
	await Action.Action();
});

// User
routes.post("/add-user", async (req: Request, res: Response) => {
	const Action = new actions.UserAction(req, res, true);
	await Action.Action();
});
routes.get("/get-user", async (req: Request, res: Response) => {
	const Action = new actions.UserAction(req, res, true);
	await Action.Action();
});
routes.post("/save-user", async (req: Request, res: Response) => {
	const Action = new actions.UserAction(req, res, true);
	await Action.Action();
});
routes.delete("/delete-user", async (req: Request, res: Response) => {
	const Action = new actions.UserAction(req, res, true);
	await Action.Action();
});

// Role
routes.post("/add-role", async (req: Request, res: Response) => {
	const Action = new actions.GenericAction(req, res, true, [models.Role]);
	await Action.Action();
});
routes.post("/save-role", async (req: Request, res: Response) => {
	const Action = new actions.GenericAction(req, res, true, [models.Role]);
	await Action.Action();
});
routes.get("/get-role", async (req: Request, res: Response) => {
	const Action = new actions.GenericAction(req, res, true, [models.Role]);
	await Action.Action();
});
routes.delete("/delete-role", async (req: Request, res: Response) => {
	const Action = new actions.GenericAction(req, res, true, [models.Role]);
	await Action.Action();
});

// ErrorLog
routes.post("/add-errorlog", async (req: Request, res: Response) => {
	const Action = new actions.GenericAction(req, res, true, [models.ErrorLog]);
	await Action.Action();
});
routes.get("/get-errorlog", async (req: Request, res: Response) => {
	const Action = new actions.ErrorLogAction(req, res, true);
	await Action.Action();
});
routes.post("/save-errorlog", async (req: Request, res: Response) => {
	const Action = new actions.ErrorLogAction(req, res, true);
	await Action.Action();
});
routes.get("/get-requestlog", async (req: Request, res: Response) => {
	const Action = new actions.ErrorLogAction(req, res, true);
	await Action.Action();
});

// Portfolio
routes.post(
	"/upload-picture-puzzle-image",
	upload.single("file"),
	async (req: any, res: Response) => {
		req.body.file = req.file;
		const Action = new actions.PortfolioAction(req, res, true);
		await Action.Action();
	},
);
routes.get("/get-picture-puzzle-image", async (req: Request, res: Response) => {
	const Action = new actions.PortfolioAction(req, res, false);
	await Action.Action();
});

routes.get("/get-data-viz", async (req: Request, res: Response) => {
	const Action = new actions.PortfolioAction(req, res, false);
	await Action.Action();
});

// Scheduling (portfolio /schedule page; 503 until Google credentials are set)
routes.use(scheduleRoutes);

export default routes;
