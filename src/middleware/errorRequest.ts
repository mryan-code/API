import { Request, Response, NextFunction } from "express";
import { loadEnv } from "../functions/loadEnv";

loadEnv();

const errorRequest = async (
	error: any,
	req: Request,
	res: Response,
	next: NextFunction,
): Promise<any> => {
	console.error("errorRequest error:", error);
};

export { errorRequest };
