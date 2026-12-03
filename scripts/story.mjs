import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createServer } from "vite";

// work.json 是首屏必读文件。源剧情里把 601 张图片以 base64 内联，
// 让它膨胀到 43MB——微信浏览器下载/解析极慢，低端机甚至直接卡死白屏。
// 这里在编译期把内联图片抽成独立文件，JSON 仅保留路径引用，
// 首屏数据降到 ~0.4MB，图片改为按需加载（浏览器只请求真正显示的）。
const INLINE_IMAGE_RE = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/;
async function externalizeInlineImages(root, outDir, urlPrefix) {
  await mkdir(outDir, { recursive: true });
  const files = new Map(); // 文件名 -> Buffer（按内容去重）
  const uriToUrl = new Map(); // 相同 data URI 复用同一路径
  let refs = 0;
  function walk(node) {
    if (typeof node === "string") {
      const m = INLINE_IMAGE_RE.exec(node);
      if (!m) return node;
      let url = uriToUrl.get(node);
      if (!url) {
        const ext = m[1] === "jpeg" ? "jpg" : m[1];
        const buf = Buffer.from(m[2].replace(/\s/g, ""), "base64");
        const name = `${createHash("md5").update(buf).digest("hex").slice(0, 16)}.${ext}`;
        url = `${urlPrefix}/${name}`;
        uriToUrl.set(node, url);
        if (!files.has(name)) files.set(name, buf);
      }
      refs++;
      return url;
    }
    if (Array.isArray(node)) {
      node.forEach((v, i) => (node[i] = walk(v)));
      return node;
    }
    if (node && typeof node === "object") {
      for (const k of Object.keys(node)) node[k] = walk(node[k]);
      return node;
    }
    return node;
  }
  walk(root);
  for (const [name, buf] of files)
    await writeFile(`${outDir}/${name}`, buf);
  // 清理上次构建遗留、本次不再引用的生成图（只动本规则命名的文件）
  for (const f of await readdir(outDir))
    if (/^[a-f0-9]{16}\.(jpg|png|webp|gif)$/.test(f) && !files.has(f))
      await unlink(`${outDir}/${f}`).catch(() => {});
  let bytes = 0;
  for (const buf of files.values()) bytes += buf.length;
  return { refs, files: files.size, bytes };
}
const [
  mode = "validate",
  file = process.env.STORY_FILE || "stories/template/story.json",
] = process.argv.slice(2);
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true },
  appType: "custom",
});
let source = "",
  json = "",
  lineOffset = 0;
// Map JSON paths to source positions without executing any author code.
function positions(text) {
  let i = 0;
  const out = new Map();
  const ws = () => {
    while (/\s/.test(text[i] || "") && i < text.length) i++;
  };
  const str = () => {
    const a = i++;
    while (i < text.length) {
      if (text[i++] === '"') break;
      if (text[i - 1] === "\\") i++;
    }
    return JSON.parse(text.slice(a, i));
  };
  function value(p) {
    ws();
    out.set(p, i);
    if (text[i] === "{") {
      i++;
      ws();
      while (text[i] !== "}") {
        const key = str();
        ws();
        i++;
        value(p ? p + "." + key : key);
        ws();
        if (text[i] !== ",") break;
        i++;
        ws();
      }
      i++;
    } else if (text[i] === "[") {
      i++;
      ws();
      let n = 0;
      while (text[i] !== "]") {
        value(p + "." + n++);
        ws();
        if (text[i] !== ",") break;
        i++;
        ws();
      }
      i++;
    } else if (text[i] === '"') str();
    else {
      while (i < text.length && !/[\s,}\]]/.test(text[i])) i++;
    }
  }
  value("");
  return out;
}
try {
  source = await readFile(file, "utf8");
  if (Buffer.byteLength(source) > 100 * 1024 * 1024)
    throw Error("脚本不能超过100MB");
  json = source;
  if (/\.md$/i.test(file)) {
    const match = /```json\s*\n([\s\S]*?)```/.exec(source);
    if (!match)
      throw Error(
        "Markdown 需要一个 ```json 剧情数据块；自然语言由创作 AI 转换，不在运行时调用 AI",
      );
    json = match[1];
    lineOffset =
      source.slice(0, match.index + match[0].indexOf(match[1])).split("\n")
        .length - 1;
  }
  const raw = JSON.parse(json);
  const { compileStory, storySchema } = await server.ssrLoadModule(
    "/src/story-engine/compiler.ts",
  );
  const { story, work } = compileStory(raw);
  if (mode === "test" || mode === "build") {
    const { testStory } = await server.ssrLoadModule(
      "/src/story-engine/testStory.ts",
    );
    const errors = testStory(story, work);
    if (errors.length) throw Error(errors.join("\n"));
  }
  if (mode === "schema") {
    const { z } = await import("zod");
    await mkdir("schemas", { recursive: true });
    await writeFile(
      "schemas/story.schema.json",
      JSON.stringify(z.toJSONSchema(storySchema), null, 2) + "\n",
    );
  } else if (mode === "build") {
    await mkdir("public", { recursive: true });
    // 首屏必读的 work.json 不内联图片，改为按需加载的独立文件
    const ext = await externalizeInlineImages(
      work,
      "public/images/wb",
      "/images/wb",
    );
    if (ext.refs)
      console.log(
        `  内联图片已外置: ${ext.refs} 处引用 → ${ext.files} 个文件 (${(ext.bytes / 1048576).toFixed(1)} MB)`,
      );
    await writeFile("public/work.json", JSON.stringify(work, null, 2) + "\n");
    const blank = compileStory(
      JSON.parse(await readFile("stories/blank/story.json", "utf8")),
    ).work;
    await writeFile(
      "public/blank-work.json",
      JSON.stringify(blank, null, 2) + "\n",
    );
    {
      const preview = compileStory(
        JSON.parse(await readFile("stories/test-preview/story.json", "utf8")),
      ).work;
      await writeFile(
        "public/test-work.json",
        JSON.stringify(preview, null, 2) + "\n",
      );
    }
  } else if (!["validate", "test"].includes(mode))
    throw Error("未知命令 " + mode);
  console.log(
    `${file}: ${mode} 通过 (${work.apps.filter((a) => a.installed).length} Apps, ${Object.values(work.data).flat().length} records, ${work.nodes.length} events, ${story.tests.length} paths)`,
  );
} catch (e) {
  let map = new Map();
  try {
    map = positions(json);
  } catch {}
  const issues = e.issues?.map((i) => ({
    field: i.path.join("."),
    message: i.message,
  })) || [{ field: e.field || "", message: e.message }];
  for (const issue of issues) {
    let field = issue.field;
    while (!map.has(field) && field.includes("."))
      field = field.slice(0, field.lastIndexOf("."));
    const syntaxPosition = /position (\d+)/.exec(issue.message);
    const pos = syntaxPosition
      ? Number(syntaxPosition[1])
      : map.get(field) || 0;
    const line = json.slice(0, pos).split("\n").length + lineOffset;
    console.error(`${file}:${line} [${issue.field || "$"}] ${issue.message}`);
  }
  process.exitCode = 1;
} finally {
  await server.close();
}
