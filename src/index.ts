import * as types from "./types";
import https from "https";
import http, { Server } from "http";
import { loadEnv } from "./functions/loadEnv";
import websockets from "./websockets";
import util from "util";
import fs from "node:fs";
import app from "./app";

loadEnv();

const globalVars: types.KeyValue = process.env;
if (!globalThis.globalVars) {
	(globalThis as unknown as types.KeyValue).globalVars = globalVars;
} else {
	Object.assign(globalThis.globalVars, globalVars);
}
let server: Server | null = null;
let serverOptions: types.KeyValue = {};
const serverKeepAliveTimeoutMS = 65000;
const serverHeadersTimeoutMS = 66000;

const startServer = async () => {
	if (globalThis.globalVars.HTTP_PROTOCOL === "https") {
		const keyPath = "certificates/" + process.env.NODE_ENV + "-key.pem";
		const certPath =
			"certificates/" + process.env.NODE_ENV + "-cert.pem";
		if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
			const key = fs.readFileSync(keyPath);
			const cert = fs.readFileSync(certPath);
			serverOptions = {
				key: key,
				cert: cert,
			};
			server = https.createServer(serverOptions, app);
		} else {
			server = http.createServer(app);
		}
	} else {
		server = http.createServer(app);
	}

	if (server) {
		server.keepAliveTimeout = serverKeepAliveTimeoutMS;
		server.headersTimeout = serverHeadersTimeoutMS;

		await websockets(server as Server).then(
			async (returnValue: types.KeyValue) => {
				if (Object.keys(returnValue).length > 0) {
					for await (const module of Object.keys(returnValue)) {
						if (
							globalThis.globalVars.GLOBAL_DEBUG_LEVEL ===
								"info" ||
							globalThis.globalVars.DEBUG_USER === "foobar"
						) {
							console.log(
								module +
									": " +
									util.inspect(
										JSON.parse(
											returnValue[module].status,
										),
										false,
										null,
										true /* enable colors */,
									),
								);
						}
					}
				}
			},
		);

		server.listen(globalThis.globalVars.HTTP_PORT, async () => {
			console.log(
				util.inspect(
					`Web server running. ${globalThis.globalVars.HTTP_PROTOCOL}://${globalThis.globalVars.HTTP_HOST}:${globalThis.globalVars.HTTP_PORT}`,
					false,
					null,
					true /* enable colors */,
				),
			);
		});
	}
};

startServer();
