import e, { Request, Response } from "express";
import { GenericAction } from "./GenericAction";
import * as types from "../types";
import * as functions from "../functions";
import * as data from "../data";
import * as validation from "../validation";
import * as middleware from "../middleware";
import { randomInt } from "crypto";
import * as models from "../models";
import moment from "moment";
import { Op, Sequelize, DataTypes } from "sequelize";
import { v6 as uuidv6 } from "uuid";
import { getChalk } from "../functions/getChalk";
import jwt from "jsonwebtoken";
import { loadEnv } from "../functions/loadEnv";

const chalk = getChalk();
import util from "util";

loadEnv();
class AuthAction extends GenericAction {
	loginAuth = async () => {
		const authenticated: types.KeyValue = { value: false };
		if (Object.hasOwn(this.parameters, "email")) {
			if (validation.isEmail(this.parameters.email)) {
				let verifyQuery: types.KeyValue | null =
					await models.User.findOne({
						subQuery: false,
						attributes: ["id", "login_token", "email", "role", "password"],
						where: {
							email: { [Op.eq]: String(this.parameters.email).toLowerCase() },
							deleted: { [Op.eq]: 0 },
						},
						limit: 1,
						logging: (sql: string) => {
							this.queries.push(sql.toString());
							if (
								globalThis.globalVars.GLOBAL_DEBUG_LEVEL ==
									"debug" ||
								globalThis.globalVars.DEBUG_USER == "foobar"
							) {
								console.log(
									"(Auth) verifyAuth sql: " + sql.toString(),
								);
							}
						},
					});

				if (
					verifyQuery &&
					typeof this.parameters.password === "string" &&
					(await functions.verifyPassword(
						this.parameters.password,
						verifyQuery.password,
					))
				) {
					verifyQuery = (await functions.formatResults(
						verifyQuery,
					)) as types.KeyValue;
					const now = moment.utc();
					const updateObject = {} as types.KeyValue;
					const newToken: string = uuidv6()
						.toLocaleUpperCase()
						.toString();
					updateObject.auth_code = null;
					updateObject.auth_code_expires = null;
					updateObject.login_token = newToken;
					const jwtToken = await functions.generateJWT({
						sub: verifyQuery.id.toString(),
						user_id: verifyQuery.id.toString(),
						email: verifyQuery.email,
						role: verifyQuery.role ?? 3,
						login_token: await functions.encryptHash(
							newToken.toString(),
						),
					});

					this.output.token = JSON.stringify({
						user_id: verifyQuery.id.toString(),
						user_jwt: jwtToken,
					});

					this.sqlObject = {};
					this.sqlObject.user_id = verifyQuery.id;
					this.sqlObject.user_date = this.parameters.user_date;
					this.sqlObject.action = 1;
					if (this.parameters.user_agent) {
						this.sqlObject.user_agent = this.parameters.user_agent;
					}
					if (this.parameters.ip_address) {
						this.sqlObject.ip_address = this.parameters.ip_address;
					}
					if (this.parameters.latitude) {
						this.sqlObject.latitude = this.parameters.latitude;
					}
					if (this.parameters.longitude) {
						this.sqlObject.longitude = this.parameters.longitude;
					}
					await models.Login.create(this.sqlObject, {
						logging: (sql: string) => {
							this.queries.push(sql.toString());
						},
					});

					this.message.push("Authenticated.");
					this.success = true;

					authenticated.value = true;

					if (Object.keys(updateObject).length > 0) {
						await models.User.update(updateObject, {
							where: {
								id: { [Op.eq]: verifyQuery.id },
							},
							logging: (sql: string) => {
								this.queries.push(sql.toString());
							},
						});
					}
				} else {
					this.message.push("Not User Found.");
					this.success = false;

					authenticated.value = false;
				}
			} else {
				this.message.push("Invalid email.");
				this.success = false;
			}
		} else {
			this.message.push("Missing email.");
			this.success = false;
		}
	};
	logoutAuth = async () => {
		const verified = await functions.verifyJWT(this.parameters.user_jwt);
		if (verified) {
			const decodedToken: types.KeyValue | undefined =
				await functions.decodeJWT(this.parameters.user_jwt);
			if (decodedToken) {
				const user = await models.User.findOne({
					subQuery: false,
					raw: true,
					nest: true,
					attributes: ["id", "email", "role", "deleted", "login_token"],
					where: { id: { [Op.eq]: decodedToken.user_id } },
					limit: 1,
				});
				const loginTokenOk =
					!decodedToken.login_token ||
					(user &&
						user.login_token ===
							(await functions.decryptHash(decodedToken.login_token)));
				if (
					user &&
					user.deleted === 0 &&
					user.email === decodedToken.email &&
					Number(user.role) === Number(decodedToken.role) &&
					loginTokenOk
				) {
					await models.User.update(
						{ login_token: null },
						{ where: { id: { [Op.eq]: user.id } } },
					);
					this.sqlObject = {};
					this.sqlObject.user_id = user.id;
					this.sqlObject.user_date = this.parameters.user_date;
					this.sqlObject.action = 2;
					await models.Login.create(this.sqlObject, {
						logging: (sql: string) => {
							this.queries.push(sql.toString());
						},
					});
					this.message.push("Securely Logged Out.");
					this.success = true;
				}
			}
			delete this.results;
		}
	};
	testAuth = async () => {
		const authenticated: types.KeyValue = { value: false };
		const verified = await functions.verifyJWT(this.parameters.user_jwt);
		const decodedToken: types.KeyValue | undefined = verified
			? await functions.decodeJWT(this.parameters.user_jwt)
			: undefined;
		if (decodedToken) {
			const user: types.KeyValue | null = await models.User.findOne({
				subQuery: false,
				raw: true,
				nest: true,
				attributes: ["id", "email", "role", "deleted", "login_token"],
				where: { id: { [Op.eq]: decodedToken.user_id } },
				limit: 1,
				logging: (sql: string) => {
					this.queries.push(sql.toString());
				},
			});
			const loginTokenOk =
				!decodedToken.login_token ||
				(user &&
					user.login_token ===
						(await functions.decryptHash(decodedToken.login_token)));
			if (
				user &&
				user.deleted === 0 &&
				user.email === decodedToken.email &&
				Number(user.role) === Number(decodedToken.role) &&
				loginTokenOk &&
				(this.parameters.user_id === undefined ||
					Number(user.id) === Number(this.parameters.user_id))
			) {
				authenticated.value = true;
			}
		}
		if (authenticated.value) {
			this.success = true;
			this.output.authenticated = authenticated.value;
			delete this.results;
		} else {
			this.success = false;
			this.status = 403;
			this.message.push("Unauthorized.");
			delete this.results;
		}
	};
	generateAuthCode = (): string => {
		const auth_code_length: number = parseInt(
			process.env.AUTH_CODE_LENGTH || "6",
		);
		const digits: number[] = [];
		while (digits.length < auth_code_length) {
			digits.push(randomInt(9) as unknown as never);
		}
		return digits.join("");
	};
	registerAuth = async () => {
		if (
			Object.hasOwn(this.parameters, "email") &&
			Object.hasOwn(this.parameters, "password")
		) {
			if (validation.isEmail(this.parameters.email)) {
				const createUserResult = await functions.createUser(this, true);
				if (createUserResult) {
					this.parameters = createUserResult.parameters;
					this.message = createUserResult.message || [];
					this.results = createUserResult.results;
					this.queries = createUserResult.queries;
				} else {
					this.message.push("Failed to create user.");
					this.success = false;
				}
			}
		}
	};
	task = async (): Promise<any> => {
		const path: types.KeyValue = {
			value: this.req.path.toString().replace("/", ""),
		};

		switch (path.value) {
			case "login-auth":
				await this.loginAuth();
				break;
			case "logout-auth":
				await this.logoutAuth();
				break;
			case "test-auth":
				await this.testAuth();
				break;
			case "registeration":
				await this.registerAuth();
				break;
			default:
				throw new Error("Invalid task");
				break;
		}
	};
}
export { AuthAction };
