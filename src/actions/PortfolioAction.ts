import { Request, Response } from "express";
import { GenericAction } from "./GenericAction";
import * as types from "../types";
import * as functions from "../functions";
import * as data from "../data";
import * as validation from "../validation";
import * as middleware from "../middleware";
import * as models from "../models";
import moment from "moment";
import { Op, Sequelize, QueryTypes } from "sequelize";
import { loadEnv } from "../functions/loadEnv";
import fs from "node:fs";
import { Blob } from "node:buffer";

// // dayjs
// import dayjs from "dayjs";
// import utc from "dayjs/plugin/utc";
// import timezone from "dayjs/plugin/timezone";
// dayjs.extend(utc);
// dayjs.extend(timezone);

loadEnv();
class PortfolioAction extends GenericAction {
	task = async (): Promise<any> => {
		const path = this.req.path.toString().replace("/", "");
		switch (path) {
			case "get-picture-puzzle-image":
				await this.getPicturePuzzleImage();
				break;
			case "get-data-viz":
				await this.getDataViz();
				break;
			case "upload-picture-puzzle-image":
				await this.uploadPicturePuzzleImage();
				break;
			default:
				throw new Error("Invalid task: " + path);
				break;
		}
	};

	getPicturePuzzleImage = async (): Promise<any> => {
		let picturePuzzleImages: types.KeyValue[] =
			await models.PicturePuzzleImage.findAll({
				attributes: {
					include: [["id", "picture_puzzle_image_id"]],
					exclude: ["id"],
				},
				where: {
					deleted: 0,
				},
			});
		if (picturePuzzleImages.length > 0) {
			picturePuzzleImages = (await functions.formatResults(
				picturePuzzleImages,
			)) as types.KeyValue[];
			for (const picturePuzzleImage of picturePuzzleImages) {
				// Existing rows stored ASCII base64 in BYTEA; toString("base64") double-encoded those and broke <img> load.
				// const base64String = picturePuzzleImage.blob.toString("base64");
				// picturePuzzleImage.blob = base64String;
				const blobValue = picturePuzzleImage.blob;
				if (Buffer.isBuffer(blobValue)) {
					const isPng =
						blobValue.length >= 8 &&
						blobValue[0] === 0x89 &&
						blobValue[1] === 0x50 &&
						blobValue[2] === 0x4e &&
						blobValue[3] === 0x47;
					const isJpeg =
						blobValue.length >= 3 &&
						blobValue[0] === 0xff &&
						blobValue[1] === 0xd8 &&
						blobValue[2] === 0xff;
					if (isPng || isJpeg) {
						picturePuzzleImage.blob = blobValue.toString("base64");
					} else {
						const asText = blobValue.toString("utf8").replace(/\s/g, "");
						if (/^[A-Za-z0-9+/]+=*$/.test(asText)) {
							picturePuzzleImage.blob = asText;
						} else {
							picturePuzzleImage.blob = blobValue.toString("base64");
						}
					}
				}
			}
			this.success = true;
			this.message.push("Picture puzzle images retrieved successfully");
			this.results = picturePuzzleImages;
		} else {
			this.success = false;
			this.message.push("Failed to retrieve picture puzzle images");
		}
	};

	getDataViz = async (): Promise<any> => {
		await models.DataViz.sync();
		const seed: Record<string, [string, number][]> = {
			submitted: [["Nov 2",1],["Nov 9",3],["Nov 16",2],["Nov 23",10],["Nov 30",37],["Dec 7",10]],
			screened: [["Oct 12",34],["Oct 19",25],["Oct 26",53],["Nov 2",86],["Nov 9",96],["Nov 16",103],["Nov 23",132],["Nov 30",146],["Dec 7",79]],
			platform: [["Greenhouse",16],["Ashby",15],["Other",14],["Email",6],["LinkedIn",5],["Rippling",3],["Lever",2],["Workday",2]],
			salary: [["75\u2013100",3],["100\u2013125",18],["125\u2013150",35],["150\u2013175",83],["175\u2013200",81],["200\u2013225",31],["225\u2013250",16],["250+",19]],
		};
		if ((await models.DataViz.count()) === 0) {
			const rows = Object.entries(seed).flatMap(([series, points]) =>
				points.map(([label, value], sort_order) => ({ series, label, value, sort_order })));
			await models.DataViz.bulkCreate(rows as any);
		}
		const rows = await models.DataViz.findAll({ where: { deleted: 0 }, order: [["series","ASC"],["sort_order","ASC"]] });
		this.success = true;
		this.message.push("Data viz retrieved successfully");
		this.results = await functions.formatResults(rows as any);
	};

	uploadPicturePuzzleImage = async (): Promise<any> => {
		try {
			if (
				globalThis.globalVars.GLOBAL_DEBUG_LEVEL == "debug" ||
				globalThis.globalVars.DEBUG_USER == "mryan"
			) {
				console.log(
					"(Portfolio) uploadPicturePuzzleImage parameters: ",
					this.parameters,
				);
			}
			if (await functions.verifyJWT(this.parameters.user_jwt)) {
				const decodedToken: types.KeyValue | undefined =
					await functions.decodeJWT(this.parameters.user_jwt);
				if (decodedToken?.user_id) {
					const imageBuffer = fs.readFileSync(
						this.parameters.file.path,
					);
					this.sqlObject = {};
					this.sqlObject.blob = imageBuffer;
					this.sqlObject.mime_type = this.parameters.file.mimetype;
					this.sqlObject.user_id = decodedToken.user_id;
					if (
						globalThis.globalVars.GLOBAL_DEBUG_LEVEL == "debug" ||
						globalThis.globalVars.DEBUG_USER == "mryan"
					) {
						console.log(
							"(Portfolio) uploadPicturePuzzleImage sqlObject: ",
							this.sqlObject,
						);
					}
					const masterValidation = await validation.validateAll(
						this,
						models.PicturePuzzleImage,
						this.sqlObject,
						this.parameters,
					);
					if (masterValidation) {
						const insertSQL: types.KeyValue =
							await models.PicturePuzzleImage.create(
								this.sqlObject,
								{
									logging: (sql: string) => {
										this.queries.push(sql.toString());
										if (
											globalThis.globalVars
												.GLOBAL_DEBUG_LEVEL ==
												"debug" ||
											globalThis.globalVars.DEBUG_USER ==
												"mryan"
										) {
											console.log(
												"(Portfolio) uploadPicturePuzzleImage sql: " +
													sql.toString(),
											);
										}
									},
								},
							);
						if (insertSQL) {
							this.success = true;
							this.message.push(
								"Picture puzzle image uploaded successfully",
							);
							this.results = [insertSQL];
						} else {
							this.success = false;
							this.message.push(
								"Failed to upload picture puzzle image",
							);
						}
					}
				} else {
					this.success = false;
					this.message.push("Unauthorized");
				}
			} else {
				this.success = false;
				this.message.push("Unauthorized");
			}
		} catch (error) {
			console.error("Error uploading picture puzzle image", error);
			throw new Error("Error uploading picture puzzle image");
		}
	};
}
export { PortfolioAction };
