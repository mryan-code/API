import { GenericAction } from "./GenericAction";
import * as types from "../types";
import * as models from "../models";
import { Op } from "sequelize";
import { loadEnv } from "../functions/loadEnv";

loadEnv();
class UserRoleAction extends GenericAction {
	cycle = async () => {
		const roleId = Number(this.parameters.role_id);
		if (![1, 2, 3].includes(roleId)) {
			this.success = false;
			this.message.push("Invalid role_id.");
			return;
		}
		const [updated] = await models.User.update(
			{ role: roleId },
			{
				where: { id: { [Op.eq]: this.parameters.user_id } },
				logging: (sql: string) => {
					this.queries.push(sql.toString());
				},
			},
		);
		if (updated > 0) {
			this.success = true;
			this.message.push("User role updated.");
		}
	};
	getRole = async () => {
		const user: types.KeyValue | null = await models.User.findOne({
			raw: true,
			attributes: [["id", "user_id"], ["role", "role_id"]],
			where: { id: { [Op.eq]: this.parameters.user_id } },
			limit: 1,
		});
		if (user) {
			this.results = [user];
			this.success = true;
		}
	};
	task = async () => {
		const path = this.req.path.toString().replace("/", "");
		switch (path) {
			case "cycle-user-role":
				await this.cycle();
				break;
			case "get-user-role":
				await this.getRole();
				break;
			default:
				throw new Error("Invalid Task: " + path);
		}
	};
}
export { UserRoleAction };
