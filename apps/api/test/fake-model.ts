// Stands in for the OpenAI-compatible model server, so API tests never call a real model.
// Tests choose how it behaves and read how often it was called through POST/GET /__control.
import { createServer, type IncomingMessage } from "node:http";

export type ModelMode = "ok" | "down" | "hang" | "rejected" | "garbage";
type Script = { mode: ModelMode; read?: unknown; pick?: unknown };

const readBody = async (req: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
};

export async function startFakeModel(port: number) {
  let script: Script = { mode: "down" };
  let calls: string[] = [];

  const server = createServer(async (req, res) => {
    const body = await readBody(req);
    const send = (status: number, json: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(json));
    };

    if (req.url === "/__control") {
      if (req.method === "POST") {
        script = JSON.parse(body) as Script;
        calls = [];
      }
      return send(200, { calls });
    }

    const name = (JSON.parse(body) as { response_format?: { json_schema?: { name?: string } } }).response_format?.json_schema?.name ?? "unknown";
    calls.push(name);
    if (script.mode === "hang") return; // never answers: the API has to give up by itself
    if (script.mode === "down") return send(500, { error: { message: "fake model is down" } });
    if (script.mode === "rejected") return send(401, { error: { message: "invalid_api_key" } });
    const content = script.mode === "garbage" ? "this is not JSON" : JSON.stringify(name === "cp1_read" ? script.read : script.pick);
    return send(200, { choices: [{ message: { content } }] });
  });

  await new Promise<void>((resolve) => server.listen(port, resolve));
  return {
    url: `http://localhost:${port}`,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}
