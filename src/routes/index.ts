import { Router } from "express";
import scheduleRoutes from "./schedule";

const routes = Router();

// Scheduling (portfolio /schedule page; 503 until Google credentials are set)
routes.use(scheduleRoutes);

export default routes;
