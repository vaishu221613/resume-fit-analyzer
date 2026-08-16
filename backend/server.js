require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const { computeMatch, extractTextFromPdf } = require("./utils/matchScore");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Store uploads in memory (works locally and in Lambda; swap for S3 in production)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are supported"));
    }
    cb(null, true);
  }
});

// Optional: only wired up if AWS credentials + bucket are configured (see README)
let s3Client = null;
if (process.env.AWS_S3_BUCKET) {
  const AWS = require("aws-sdk");
  s3Client = new AWS.S3({ region: process.env.AWS_REGION || "ap-south-1" });
}

async function uploadToS3(buffer, filename) {
  if (!s3Client) return null;
  const key = `resumes/${uuidv4()}-${filename}`;
  await s3Client
    .putObject({
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: "application/pdf"
    })
    .promise();
  return `s3://${process.env.AWS_S3_BUCKET}/${key}`;
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.post("/api/analyze", upload.single("resume"), async (req, res) => {
  try {
    const { jobDescription } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: "Resume PDF is required." });
    }
    if (!jobDescription || jobDescription.trim().length < 20) {
      return res.status(400).json({ error: "Please provide a fuller job description." });
    }

    const resumeText = await extractTextFromPdf(req.file.buffer);

    if (!resumeText || resumeText.trim().length < 20) {
      return res.status(422).json({
        error: "Couldn't extract readable text from this PDF. It may be a scanned image."
      });
    }

    const result = computeMatch(resumeText, jobDescription);

    // Fire-and-forget S3 archival; doesn't block the response if it fails
    let storagePath = null;
    try {
      storagePath = await uploadToS3(req.file.buffer, req.file.originalname);
    } catch (s3Err) {
      console.error("S3 upload failed (non-fatal):", s3Err.message);
    }

    res.json({
      id: uuidv4(),
      analyzedAt: new Date().toISOString(),
      storagePath,
      ...result
    });
  } catch (err) {
    console.error("Analyze error:", err);
    res.status(500).json({ error: "Something went wrong analyzing the resume." });
  }
});

app.listen(PORT, () => {
  console.log(`Resume Analyzer backend running on http://localhost:${PORT}`);
});

module.exports = app;
