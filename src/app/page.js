'use client';

import { useState, useEffect, useRef } from 'react';
import { SunIcon, MoonIcon } from '@heroicons/react/24/solid';
import './globals.css';

export default function Home() {
  const [resumeFile, setResumeFile] = useState(null);
  const [jdFile, setJdFile] = useState(null);
  const [selectedProfile, setSelectedProfile] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState('light');
  const resumeInputRef = useRef(null);
  const jdInputRef = useRef(null);

  const profiles = [
    { value: 'full-stack-dev', label: 'Full-Stack Developer', description: 'Proficient in JavaScript, React, Node.js, Express, MongoDB/PostgreSQL, REST APIs, GraphQL, AWS/GCP, Git.' },
    { value: 'data-analyst', label: 'Data Analyst', description: 'Skilled in SQL, Python, R, Excel, Tableau/Power BI, statistical analysis, data cleaning, machine learning basics.' },
    { value: 'telesales', label: 'Telesales Representative', description: 'Experience in cold calling, customer relationship management, Salesforce/HubSpot, persuasion, sales quotas.' },
    { value: 'devops-engineer', label: 'DevOps Engineer', description: 'Expertise in Docker, Kubernetes, CI/CD pipelines, AWS/Azure, Linux, scripting (Bash/Python), monitoring tools.' },
    { value: 'ui-ux-designer', label: 'UI/UX Designer', description: 'Proficient in Figma, Adobe XD, user research, wireframing, prototyping, usability testing.' },
  ];

  // Load theme from localStorage or default to light
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  // Toggle theme and save to localStorage
  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  const resetForm = () => {
    setResumeFile(null);
    setJdFile(null);
    setSelectedProfile('');
    if (resumeInputRef.current) resumeInputRef.current.value = '';
    if (jdInputRef.current) jdInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!resumeFile) {
      setError('Resume is required.');
      return;
    }
    if (resumeFile.size > 5 * 1024 * 1024) {
      setError('Resume file size must be under 5MB.');
      return;
    }
    if (jdFile && jdFile.size > 5 * 1024 * 1024) {
      setError('JD file size must be under 5MB.');
      return;
    }

    setLoading(true);
    setError('');
    setAnalysis('');

    const formData = new FormData();
    formData.append('resume', resumeFile);
    if (jdFile) {
      formData.append('jd', jdFile);
    } else if (selectedProfile) {
      const profileDesc = profiles.find(p => p.value === selectedProfile)?.description || '';
      formData.append('profile', profileDesc);
    }

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setAnalysis(data.result);
        resetForm(); // Auto-reset form after successful analysis
      } else {
        setError(data.error || 'Analysis failed.');
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <h1>Resume Analyzer</h1>
          <button onClick={toggleTheme} className="theme-toggle" aria-label="Toggle theme">
            {theme === 'light' ? <MoonIcon /> : <SunIcon />}
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Upload Resume (PDF, max 5MB):</label>
            <input
              type="file"
              accept=".pdf"
              ref={resumeInputRef}
              onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="form-group">
            <label>Upload Job Description (PDF, optional, max 5MB):</label>
            <input
              type="file"
              accept=".pdf"
              ref={jdInputRef}
              onChange={(e) => setJdFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="form-group">
            <label>Or Select Job Profile:</label>
            <select
              value={selectedProfile}
              onChange={(e) => setSelectedProfile(e.target.value)}
              disabled={!!jdFile}
            >
              <option value="">Select a profile</option>
              {profiles.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={loading} className="submit-button">
            {loading ? 'Analyzing...' : 'Analyze Resume'}
          </button>
        </form>
        <button onClick={resetForm} className="submit-button" style={{ marginTop: '1rem' }}>
          Reset Form
        </button>
        {error && <p className="error">{error}</p>}
        {analysis && (
          <div className="analysis">
            <h2>Analysis Result:</h2>
            <pre className="analysis-pre">{analysis}</pre>
          </div>
        )}
      </div>
    </div>
  );
}