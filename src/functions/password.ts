import crypto from "crypto";

// Same scrypt format as llm-hub (scrypt:<salt b64>:<hash b64>) so one
// tbl_user.password_hash serves both apps after the DB merge.
const KEY_LENGTH = 64;

export function hashPassword(password: string): Promise<string> {
	const salt = crypto.randomBytes(16);
	return new Promise((resolve, reject) => {
		crypto.scrypt(password, salt, KEY_LENGTH, (err, derivedKey) => {
			if (err) return reject(err);
			resolve(`scrypt:${salt.toString("base64")}:${derivedKey.toString("base64")}`);
		});
	});
}

export function verifyPassword(password: string, stored: string): Promise<boolean> {
	if (typeof stored !== "string") return Promise.resolve(false);
	const parts = stored.split(":");
	if (parts.length !== 3 || parts[0] !== "scrypt") return Promise.resolve(false);
	const salt = Buffer.from(parts[1], "base64");
	const expected = Buffer.from(parts[2], "base64");
	if (expected.length === 0) return Promise.resolve(false);
	return new Promise((resolve, reject) => {
		crypto.scrypt(password, salt, expected.length, (err, derivedKey) => {
			if (err) return reject(err);
			resolve(crypto.timingSafeEqual(derivedKey, expected));
		});
	});
}
