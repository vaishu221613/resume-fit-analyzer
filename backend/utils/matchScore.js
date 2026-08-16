/**
 * matchScore.js
 * Lightweight keyword/skill matching between a resume and a job description.
 * No heavy ML dependency required — uses a curated skill dictionary + basic
 * text normalization so it runs fast and cheaply (good fit for Lambda).
 */

// A small, expandable dictionary of common tech skills / keywords.
// In a real product this would live in a database or be generated dynamically.
const SKILL_DICTIONARY = [
  "javascript", "typescript", "python", "java", "c++", "c#", "go", "rust",
  "react", "react.js", "redux", "vue", "angular", "next.js", "node.js", "node",
  "express", "express.js", "django", "flask", "spring boot", "graphql", "rest api",
  "html", "css", "tailwind", "sass",
  "sql", "postgresql", "mysql", "mongodb", "dynamodb", "redis", "nosql",
  "aws", "s3", "ec2", "lambda", "api gateway", "cloudformation", "rds",
  "azure", "gcp", "docker", "kubernetes", "ci/cd", "jenkins", "terraform",
  "git", "github", "gitlab", "linux", "bash",
  "machine learning", "deep learning", "nlp", "tensorflow", "pytorch",
  "pandas", "numpy", "scikit-learn", "data analysis", "data structures",
  "algorithms", "system design", "microservices", "agile", "scrum",
  "unit testing", "jest", "junit", "figma", "ui/ux"
];

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.+#/ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSkills(text) {
  const normalized = normalize(text);
  const found = new Set();

  for (const skill of SKILL_DICTIONARY) {
    const pattern = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(normalized)) {
      found.add(skill);
    }
  }
  return found;
}

/**
 * Compares resume text against a job description and returns a match score
 * plus the specific skills that are missing.
 */
function computeMatch(resumeText, jobDescriptionText) {
  const resumeSkills = extractSkills(resumeText);
  const jdSkills = extractSkills(jobDescriptionText);

  if (jdSkills.size === 0) {
    return {
      score: 0,
      matchedSkills: [],
      missingSkills: [],
      note: "No recognizable skills found in the job description."
    };
  }

  const matched = [...jdSkills].filter((s) => resumeSkills.has(s));
  const missing = [...jdSkills].filter((s) => !resumeSkills.has(s));

  const score = Math.round((matched.length / jdSkills.size) * 100);

  return {
    score,
    matchedSkills: matched.sort(),
    missingSkills: missing.sort(),
    resumeSkillCount: resumeSkills.size,
    jdSkillCount: jdSkills.size
  };
}

async function extractTextFromPdf(buffer) {
  // pdfjs-dist expects a Uint8Array
  const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const doc = await loadingTask.promise;

  let fullText = "";
  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    fullText += pageText + "\n";
  }
  return fullText;
}

module.exports = { computeMatch, extractSkills, normalize, extractTextFromPdf };
