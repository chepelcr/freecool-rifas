import { Router, type IRouter } from "express";
import { db, uploadsTable } from "@workspace/db";
import { UploadFileBody } from "@workspace/api-zod";
import { writeFile, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { randomUUID } from "node:crypto";

const router: IRouter = Router();

const UPLOADS_DIR = join(process.cwd(), "uploads");
const UPLOADS_URL_PREFIX = "/api/uploads";

router.get("/uploads/:filename", async (req, res): Promise<void> => {
  const filename = req.params.filename as string;
  // Sanitize filename (no path traversal)
  if (!filename || filename.includes("..") || filename.includes("/")) {
    res.status(400).json({ error: "Invalid filename" });
    return;
  }
  const filepath = join(UPLOADS_DIR, filename);
  res.sendFile(filepath, (err) => {
    if (err) {
      res.status(404).json({ error: "File not found" });
    }
  });
});

router.post("/upload", async (req, res): Promise<void> => {
  const parsed = UploadFileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { filename, contentBase64, purpose } = parsed.data;

  try {
    await mkdir(UPLOADS_DIR, { recursive: true });

    const ext = extname(filename) || ".bin";
    const savedFilename = `${randomUUID()}${ext}`;
    const buffer = Buffer.from(contentBase64, "base64");
    await writeFile(join(UPLOADS_DIR, savedFilename), buffer);

    await db.insert(uploadsTable).values({
      filename: savedFilename,
      url: `${UPLOADS_URL_PREFIX}/${savedFilename}`,
      purpose: purpose ?? "other",
    });

    res.json({ url: `${UPLOADS_URL_PREFIX}/${savedFilename}` });
  } catch (err) {
    req.log.error({ err }, "Failed to upload file");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
