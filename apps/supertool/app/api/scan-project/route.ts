import { scanProjectRoutes } from "@overseer/projects/server"

/** Which dashboard project a scan belongs to. */
export const { GET, PUT, PATCH, DELETE, POST } = scanProjectRoutes("supertool")
