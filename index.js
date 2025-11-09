// index.js
import http from "http";
import { Command } from "commander";
import fs from "fs";
import path from "path";
import superagent from "superagent";

const { promises: fsp } = fs;

// =============================
// 1. Обробка аргументів командного рядка
// =============================
const program = new Command();

program
  .requiredOption("-h, --host <host>", "Host address")
  .requiredOption("-p, --port <port>", "Port number")
  .requiredOption("-c, --cache <path>", "Cache directory path");

program.parse(process.argv);
const options = program.opts();

// =============================
// 2. Перевірка та створення директорії кешу
// =============================
if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
  console.log(`Створено теку кешу: ${options.cache}`);
}

// =============================
// 3. Допоміжна функція для отримання шляху файлу
// =============================
const getFilePath = (code) => path.join(options.cache, `${code}.jpg`);

// =============================
// 4. Основна логіка обробки запитів
// =============================
const server = http.createServer(async (req, res) => {
  const method = req.method;
  const code = req.url.slice(1); // Наприклад: /200 → "200"
  const targetPath = getFilePath(code);

  // Ігноруємо запити без коду (наприклад, /)
  if (!code) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Bad Request: потрібно вказати код, напр. /200");
    return;
  }

  try {
    if (method === "GET") {
      // ============================================
      //  GET — отримання картинки з кешу або http.cat
      // ============================================
      try {
        const data = await fsp.readFile(targetPath);
        res.writeHead(200, { "Content-Type": "image/jpeg" });
        res.end(data);
        console.log(`Відправлено з кешу: ${code}`);
      } catch {
        console.log(`Кеш відсутній. Отримую з http.cat/${code} ...`);
        try {
          const response = await superagent.get(`https://http.cat/${code}`);
          const imgBuffer = response.body;

          await fsp.writeFile(targetPath, imgBuffer);
          res.writeHead(200, { "Content-Type": "image/jpeg" });
          res.end(imgBuffer);
          console.log(`Завантажено та збережено: ${code}`);
        } catch {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end("Not Found");
          console.log(`Не знайдено на http.cat: ${code}`);
        }
      }
    } else if (method === "PUT") {
      // ============================================
      //  PUT — записати або замінити картинку в кеші
      // ============================================
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);
      await fsp.writeFile(targetPath, buffer);
      res.writeHead(201, { "Content-Type": "text/plain" });
      res.end("Created");
      console.log(`Збережено/оновлено файл: ${code}`);
    } else if (method === "DELETE") {
      // ============================================
      //  DELETE — видалити файл із кешу
      // ============================================
      await fsp.unlink(targetPath);
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("Deleted");
      console.log(`Видалено файл: ${code}`);
    } else {
      // ============================================
      //  Інші методи — не дозволені
      // ============================================
      res.writeHead(405, { "Content-Type": "text/plain" });
      res.end("Method Not Allowed");
      console.log(`Метод ${method} не дозволено`);
    }
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Internal Server Error");
    console.error("Помилка:", err.message);
  }
});

// =============================
// 5. Запуск сервера
// =============================
server.listen(options.port, options.host, () => {
  console.log(`Сервер запущено на http://${options.host}:${options.port}`);
  console.log(`🗂 Кеш директорія: ${options.cache}`);
});
