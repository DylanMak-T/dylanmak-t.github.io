// Run "node build.mjs" to refresh the standalone, offline copy after editing the site.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const read = file => readFileSync(file, "utf8");
const types = { svg: "svg+xml", webp: "webp", png: "png", jpg: "jpeg", jpeg: "jpeg" };
const scripts = [];
const html = read("index.html")
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + read("styles.css") + '</style>')
  .replace(/\n  <script defer src="([^"]+)"><\/script>/g, (_, file) => {
    scripts.push(read(file));
    return "";
  })
  .replace("</body>", () => "<script>\n" + scripts.join("\n") + "\n</script>\n</body>")
  .replace(/(["'])(assets\/[^"'\n]+\.(svg|webp|png|jpe?g))\1/g, (_, quote, file, ext) => {
    return quote + "data:image/" + types[ext] + ";base64," + readFileSync(file).toString("base64") + quote;
  });

mkdirSync("output", { recursive: true });
writeFileSync("output/Portfolio.html", html);
