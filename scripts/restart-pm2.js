#!/usr/bin/env node
// Called by nodemon on restart (see nodemon.json): rebuild dist, then
// restart the PM2 app so the Studio's PM2 copy serves the new code.
const { execFileSync } = require("child_process");
const path = require("path");

const appRoot = path.resolve(__dirname, "..");
const pm2AppName = (process.env.PM2_APP || "api").trim() || "api";

function run(command, args) {
	execFileSync(command, args, { cwd: appRoot, stdio: "inherit" });
}

try {
	console.log("[nodemon] rebuilding dist...");
	run("npm", ["run", "build"]);
	console.log(`[nodemon] restarting PM2 app: ${pm2AppName}`);
	try {
		run("pm2", ["restart", pm2AppName, "--update-env"]);
	} catch {
		// App not registered yet — start it the normal way.
		run("npm", ["run", "start:pm2"]);
	}
} catch (error) {
	console.error("[nodemon] PM2 restart failed:", error.message);
	process.exit(1);
}
