import { type AdminContext } from "./context.js";
/** `GET|POST ${prefix}/:model/add/` */
export declare function addHandler(c: AdminContext): Promise<Response>;
/** `GET|POST ${prefix}/:model/:pk/change/` (GET は `view`、POST は `change` を要する) */
export declare function changeHandler(c: AdminContext): Promise<Response>;
//# sourceMappingURL=form.d.ts.map