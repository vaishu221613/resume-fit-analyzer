# Fit Check — Smart Resume Analyzer & Job-Fit Score

A small full-stack app that scores how well a resume matches a job description.
Upload a PDF resume, paste a job description, and get a match percentage plus
a list of matched vs. missing skills.

**Stack:** React (Vite) · Node.js/Express · AWS (S3 + Lambda/EC2 + DynamoDB or RDS)

---

## 1. Project structure

```
resume-analyzer/
├── backend/
│   ├── server.js            # Express API (POST /api/analyze, GET /api/health)
│   ├── utils/matchScore.js  # PDF text extraction + skill matching logic
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx           # Upload form + results UI
    │   ├── main.jsx
    │   └── index.css
    ├── index.html
    ├── vite.config.js
    └── package.json
```

---

## 2. Run it locally (do this first)

**Backend:**
```bash
cd backend
npm install
cp .env.example .env
npm start
# Runs on http://localhost:5000
```

**Frontend (in a second terminal):**
```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:3000, proxies /api to the backend
```

Open `http://localhost:3000`, upload a PDF resume, paste a job description, and
click "Check my fit." Confirm you get a score back before moving to deployment —
don't debug AWS and app logic at the same time.

---

## 3. How the matching works (for your interview explanation)

- The backend extracts raw text from the uploaded PDF using `pdfjs-dist`.
- Both the resume text and job description are normalized (lowercased, punctuation stripped).
- Both are checked against a curated dictionary of ~60 common tech skills/keywords (`SKILL_DICTIONARY` in `matchScore.js`).
- Score = `(skills in both resume AND JD) / (total skills mentioned in JD) × 100`.
- This is intentionally simple keyword matching, not embeddings/ML — be upfront about that if asked. A natural "what would you improve" answer: swap the dictionary lookup for vector embeddings (e.g., via a sentence-transformer or Bedrock embeddings) to catch synonyms like "Postgres" vs "PostgreSQL."

---

## 4. Deploy to AWS

You have two reasonable paths. **Pick the serverless path if you want to talk about Lambda in your interview** (recommended — it's a stronger signal than "I put it on EC2").

### Path A: Serverless (Lambda + API Gateway) — recommended

1. **Package the backend for Lambda** using a thin adapter (`serverless-http`):
   ```bash
   cd backend
   npm install serverless-http
   ```
   Add to `server.js`:
   ```js
   const serverless = require("serverless-http");
   module.exports.handler = serverless(app);
   ```
2. **Create the Lambda function** (AWS Console → Lambda → Create function → Node.js 20.x runtime), upload a zip of `backend/` (including `node_modules`).
3. **Set environment variables** in the Lambda config (from your `.env`): `AWS_S3_BUCKET`, `AWS_REGION`.
4. **Create an API Gateway HTTP API**, point all routes (`ANY /{proxy+}`) to your Lambda.
5. **Note the invoke URL** — that's your backend API base.

### Path B: EC2 / Elastic Beanstalk — simpler, less config

1. Create an EC2 t2.micro (free tier) instance, or use `eb init` + `eb create` for Elastic Beanstalk.
2. Install Node.js, clone your repo, `npm install`, run with `pm2` or as a systemd service so it survives reboots.
3. Open port 5000 (or put it behind an Nginx reverse proxy on port 80) in the security group.

### Frontend: S3 static hosting (either path)

1. Build it: `cd frontend && npm run build` → produces `dist/`.
2. Create an S3 bucket, enable **Static website hosting**, set `index.html` as the index document.
3. Set the bucket policy to allow public read (`s3:GetObject`) — or better, use **CloudFront** in front of the bucket for HTTPS + caching (extra AWS talking point).
4. Before building, point the frontend at your deployed backend:
   ```bash
   echo "VITE_API_BASE_URL=https://<your-api-gateway-or-ec2-url>/api" > frontend/.env
   npm run build
   ```
5. Upload `dist/` contents to the bucket:
   ```bash
   aws s3 sync dist/ s3://your-bucket-name --delete
   ```

### Optional: persist scan history (DynamoDB)

If you want a database talking point beyond S3:
1. Create a DynamoDB table `ResumeScans` with partition key `id` (string).
2. In `server.js`, after computing the match result, write it to DynamoDB using the `aws-sdk` client already imported.
3. This gives you a "here's how I'd let a user see their past scans" answer if asked about future features.

---

## 5. IAM — do this properly (interviewers notice)

Don't hardcode AWS keys. For Lambda, attach an **IAM execution role** with a scoped policy (`s3:PutObject` on just your bucket, `dynamodb:PutItem` on just your table) — not `AdministratorAccess`. This is a strong, easy talking point: *"I scoped the IAM role to least privilege instead of using broad permissions."*

---

## 6. Your interview pitch (60–90 seconds)

> "I built a tool that scores how well a resume matches a job description — I was applying to internships myself and wanted something to sanity-check my resume against JDs before applying. The frontend is React, built with Vite. Users upload a PDF and paste a job description; the backend, a Node/Express API, extracts the resume text and compares it against the JD using a skill-matching algorithm I wrote. I deployed the backend as an AWS Lambda function behind API Gateway — I chose serverless over an always-on EC2 instance because the workload is bursty, so it's more cost-efficient and scales automatically. The frontend is hosted as a static site on S3. I also made sure the Lambda's IAM role was scoped to least privilege rather than using broad permissions."

**Be ready for these follow-ups:**
- *"Why not use an LLM/embeddings for matching?"* → "I kept it to keyword matching to keep it fast and free to run at small scale — embeddings would catch synonyms better, and that's the first thing I'd add."
- *"What if the PDF is a scanned image?"* → "Right now it returns a clear error since there's no OCR step — I'd add Amazon Textract for that."
- *"How would you scale this?"* → "Lambda already scales automatically per-request; the main bottleneck would be the skill dictionary being static — I'd move it to DynamoDB so it can grow without a redeploy."

---

## 7. Before the interview: checklist

- [ ] App runs locally end-to-end (backend + frontend)
- [ ] Deployed and reachable via a public URL (even just the S3 static site + Lambda API)
- [ ] Can explain the matching algorithm in plain English, honestly (it's keyword matching, not ML — don't oversell it)
- [ ] Can name one specific bug you hit and how you fixed it
- [ ] Can name one thing you'd improve given more time
- [ ] `.env` / AWS credentials are NOT committed to git (`.gitignore` includes `.env`)
