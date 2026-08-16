import { useState, useRef } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export default function App() {
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    if (selected && selected.type !== "application/pdf") {
      setError("Please upload a PDF file.");
      return;
    }
    setError("");
    setFile(selected || null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!file) {
      setError("Add your resume as a PDF before checking fit.");
      return;
    }
    if (jobDescription.trim().length < 20) {
      setError("Paste a fuller job description (a couple of sentences at least).");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("resume", file);
      formData.append("jobDescription", jobDescription);

      const res = await fetch(`${API_BASE}/analyze`, {
        method: "POST",
        body: formData
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      setResult(data);
    } catch (err) {
      setError(err.message || "Couldn't reach the server. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <div className="eyebrow">Fit Check</div>
      <h1>How well does your resume fit the role?</h1>
      <p className="subhead">
        Upload your resume and paste a job description. We'll measure the overlap
        and show exactly which skills are already a match — and which ones are missing.
      </p>

      <div className="card">
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="resume-upload">Resume (PDF)</label>
            <div
              className={`dropzone ${file ? "has-file" : ""}`}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                id="resume-upload"
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
              />
              <div>{file ? file.name : "Click to choose a PDF"}</div>
              <div className="hint">
                {file ? `${(file.size / 1024).toFixed(0)} KB — ready` : "Max 5MB"}
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="jd">Job description</label>
            <textarea
              id="jd"
              placeholder="Paste the full job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
          </div>

          {error && <div className="error-banner">{error}</div>}

          <button type="submit" className="submit" disabled={loading}>
            {loading ? "Measuring..." : "Check my fit"}
          </button>
        </form>

        {result && (
          <div className="results">
            <div className="tape-label">
              <span>Match score</span>
              <span>{result.score}%</span>
            </div>
            <div className="tape">
              <div className="tape-fill" style={{ width: `${result.score}%` }}>
                <span className="tape-score">{result.score}%</span>
              </div>
            </div>

            <div className="skills-grid">
              <div className="skills-col">
                <h3><span className="dot green"></span>Matched skills</h3>
                {result.matchedSkills?.length ? (
                  <div className="chip-list">
                    {result.matchedSkills.map((s) => (
                      <span key={s} className="chip matched">{s}</span>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">No overlapping skills found.</div>
                )}
              </div>

              <div className="skills-col">
                <h3><span className="dot red"></span>Missing skills</h3>
                {result.missingSkills?.length ? (
                  <div className="chip-list">
                    {result.missingSkills.map((s) => (
                      <span key={s} className="chip missing">{s}</span>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">Nothing missing — full coverage.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <footer>RESUME × JOB DESCRIPTION — MEASURED LOCALLY, NEVER STORED WITHOUT CONSENT</footer>
    </div>
  );
}
