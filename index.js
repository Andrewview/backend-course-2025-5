import http from "http";
import { Command } from "commander";
import fs from "fs";
import path from "path";
import { promises as fsp } from "fs";
import superagent from "superagent";
const program = new Command();

program
  .requiredOption("-h, --host <host>", "Server host")
  .requiredOption("-p, --port <port>", "Server port")
  .requiredOption("-c, --cache <path>", "Cache directory");

program.parse(process.argv);
const options = program.opts();

// створення кеш директорії, якщо немає
if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Proxy server running!");
});

server.listen(options.port, options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}/`);
});


const filePath = (code) => path.join(options.cache, `${code}.jpg`);

server.on("request", async (req, res) => {
  const code = req.url.slice(1); // наприклад /200 → 200
  const target = filePath(code);

  try {
    if (req.method === "GET") {
      const data = await fsp.readFile(target);
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      res.end(data);
    } else if (req.method === "PUT") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      await fsp.writeFile(target, Buffer.concat(chunks));
      res.writeHead(201);
      res.end("Created");
    } else if (req.method === "DELETE") {
      await fsp.unlink(target);
      res.writeHead(200);
      res.end("Deleted");
    } else {
      res.writeHead(405);
      res.end("Method Not Allowed");
    }
  } catch {
    res.writeHead(404);
    res.end("Not Found");
  }
});



if (req.method === "GET") {
  try {
    const data = await fsp.readFile(target);
    res.writeHead(200, { "Content-Type": "image/jpeg" });
    res.end(data);
  } catch {
    try {
      const response = await superagent.get(`https://http.cat/${code}`);
      await fsp.writeFile(target, response.body);
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      res.end(response.body);
    } catch {
      res.writeHead(404);
      res.end("Not Found");
    }
  }
}