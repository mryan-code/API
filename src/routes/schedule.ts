import { Request, Response, Router } from "express";
import { google } from "googleapis";

/**
 * Public scheduling endpoints for the portfolio /schedule page.
 *
 * Credentials come from env only — never hardcode:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN,
 *   GOOGLE_CALENDAR_ID (optional, defaults to "primary")
 * See SCHEDULING-SETUP.md in the Vue repo for how Matt generates these.
 * When unconfigured, both endpoints return 503 so the page can show a
 * graceful "not switched on yet" state instead of fake availability.
 */

const scheduleRoutes = Router();
const TIME_ZONE = "America/Toronto";
const MEETING_MINUTES = 60;
const MAX_RANGE_DAYS = 14;

const isConfigured = (): boolean =>
	Boolean(
		process.env.GOOGLE_CLIENT_ID &&
			process.env.GOOGLE_CLIENT_SECRET &&
			process.env.GOOGLE_REFRESH_TOKEN,
	);

const calendarClient = () => {
	const auth = new google.auth.OAuth2(
		process.env.GOOGLE_CLIENT_ID,
		process.env.GOOGLE_CLIENT_SECRET,
	);
	auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
	return google.calendar({ version: "v3", auth });
};

const calendarId = (): string => process.env.GOOGLE_CALENDAR_ID || "primary";

const notConfigured = (res: Response): void => {
	res.status(503).json({
		success: false,
		message: "Scheduling is not configured yet.",
	});
};

scheduleRoutes.get("/api/schedule/availability", async (req: Request, res: Response) => {
	if (!isConfigured()) { notConfigured(res); return; }
	const from = new Date(String(req.query.from || ""));
	const to = new Date(String(req.query.to || ""));
	if (isNaN(from.getTime()) || isNaN(to.getTime()) || to <= from) {
		res.status(400).json({ success: false, message: "Valid from/to dates are required." });
		return;
	}
	if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * 24 * 60 * 60 * 1000) {
		res
			.status(400)
			.json({ success: false, message: `Range is limited to ${MAX_RANGE_DAYS} days.` });
		return;
	}
	try {
		const calendar = calendarClient();
		const result = await calendar.freebusy.query({
			requestBody: {
				timeMin: from.toISOString(),
				timeMax: to.toISOString(),
				timeZone: TIME_ZONE,
				items: [{ id: calendarId() }],
			},
		});
		const busy = result.data.calendars?.[calendarId()]?.busy || [];
		// Busy intervals only — never event titles or details.
		res.json({
			success: true,
			timeZone: TIME_ZONE,
			busy: busy.map((block) => ({ start: block.start, end: block.end })),
		});
	} catch (error) {
		console.error("schedule availability error:", error);
		res
			.status(502)
			.json({ success: false, message: "Could not read calendar availability." });
	}
});

scheduleRoutes.post("/api/schedule/book", async (req: Request, res: Response) => {
	if (!isConfigured()) { notConfigured(res); return; }
	const { start, name, email, reason } = req.body || {};
	const startDate = new Date(String(start || ""));
	if (isNaN(startDate.getTime()) || startDate.getTime() <= Date.now()) {
		res.status(400).json({ success: false, message: "A future start time is required." });
		return;
	}
	if (!name || typeof name !== "string" || !name.trim()) {
		res.status(400).json({ success: false, message: "Your name is required." });
		return;
	}
	if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		res.status(400).json({ success: false, message: "A valid email is required." });
		return;
	}
	const endDate = new Date(startDate.getTime() + MEETING_MINUTES * 60 * 1000);
	try {
		const calendar = calendarClient();
		// Re-check freebusy at booking time so two visitors can't double-book.
		const freebusy = await calendar.freebusy.query({
			requestBody: {
				timeMin: startDate.toISOString(),
				timeMax: endDate.toISOString(),
				timeZone: TIME_ZONE,
				items: [{ id: calendarId() }],
			},
		});
		const conflicts = freebusy.data.calendars?.[calendarId()]?.busy || [];
		if (conflicts.length > 0) {
			res
				.status(409)
				.json({ success: false, message: "That slot was just taken. Pick another." });
			return;
		}
		const event = await calendar.events.insert({
			calendarId: calendarId(),
			sendUpdates: "all",
			requestBody: {
				summary: `Call with ${name.trim()}`,
				description: [
					"Booked via the portfolio scheduling page.",
					reason ? `\nAbout: ${String(reason).slice(0, 1000)}` : "",
				].join(""),
				start: { dateTime: startDate.toISOString(), timeZone: TIME_ZONE },
				end: { dateTime: endDate.toISOString(), timeZone: TIME_ZONE },
				attendees: [{ email: email.trim(), displayName: name.trim() }],
			},
		});
		res.json({ success: true, eventId: event.data.id });
	} catch (error) {
		console.error("schedule book error:", error);
		res.status(502).json({ success: false, message: "Booking failed on the calendar side." });
	}
});

export default scheduleRoutes;
