import jwt from "jsonwebtoken";
import { loadEnv } from "./loadEnv";
import * as types from "../types";

loadEnv();

const setupJWT = async () => {
	const jwtSecret: string = process.env.JWT_SECRET as string;
	const jwtExpiration: string = process.env.JWT_EXPIRATION as string;
	const jwtAlgorithm = process.env.JWT_ALGORITHM as jwt.Algorithm;
	return { jwtSecret, jwtExpiration, jwtAlgorithm };
};

const generateJWT = async (payload: any) => {
	const { jwtSecret, jwtExpiration, jwtAlgorithm } = await setupJWT();
	const claims = { ...payload };
	const userId = claims.user_id ?? claims.sub;
	if (userId !== undefined && userId !== null) {
		claims.user_id = String(userId);
		claims.sub = String(userId);
	}
	return jwt.sign(claims, jwtSecret, {
		expiresIn: jwtExpiration,
		algorithm: jwtAlgorithm,
	} as jwt.SignOptions);
};

// A valid signature is not enough: the unified hub/API token must carry
// sub == user_id, an email, and an integer role. Anything else (including
// pre-merge API tokens and hub tokens issued before role claims existed)
// is rejected here; callers that need current role/deleted state also
// check tbl_user.
const verifyJWT = async (token: string) => {
	try {
		if (!token || typeof token !== "string") return false;
		const { jwtSecret, jwtAlgorithm } = await setupJWT();
		const decoded = jwt.verify(token, jwtSecret, {
			algorithms: [jwtAlgorithm],
		}) as jwt.JwtPayload;
		const sub = Number(decoded.sub);
		const userId = Number((decoded as types.KeyValue).user_id);
		const role = Number((decoded as types.KeyValue).role);
		if (!Number.isInteger(sub) || sub <= 0) return false;
		if (!Number.isInteger(userId) || userId !== sub) return false;
		if (typeof decoded.email !== "string" || !decoded.email.includes("@")) return false;
		if (!Number.isInteger(role) || role <= 0) return false;
		return decoded;
	} catch (error) {
		return false;
	}
};

const decodeJWT = async (token: string) => {
	return (await jwt.decode(token)) as types.KeyValue | undefined;
};
export { generateJWT, verifyJWT, decodeJWT };
