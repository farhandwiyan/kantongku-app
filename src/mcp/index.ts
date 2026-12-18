import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {createMcpServer} from "./server";

async function main() {
    const server = createMcpServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);

    console.error("Kantongku MCP server running on stdio");
}

main().catch((err) => {
    console.error("Error in Kantongku MCP Server:", err);
    process.exit(1);
})
