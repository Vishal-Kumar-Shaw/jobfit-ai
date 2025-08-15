import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import PDFParser from 'pdf2json';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export async function POST(req) {
  try {
    // Parse form data using NextRequest
    const formData = await req.formData();
    const resumeFile = formData.get('resume');
    const jdFile = formData.get('jd');
    const profile = formData.get('profile');

    // Validate resume file
    if (!resumeFile) {
      return NextResponse.json({ error: 'Resume (PDF) is required' }, { status: 400 });
    }

    // Save uploaded files temporarily
    const tempDir = os.tmpdir();
    const resumePath = path.join(tempDir, `resume-${Date.now()}.pdf`);
    let jdPath;

    // Write resume file
    const resumeBuffer = Buffer.from(await resumeFile.arrayBuffer());
    await fs.writeFile(resumePath, resumeBuffer);

    // Extract resume text using pdf2json
    const resumeText = await new Promise((resolve, reject) => {
      const pdfParser = new PDFParser();
      pdfParser.on('pdfParser_dataError', err => reject(err));
      pdfParser.on('pdfParser_dataReady', pdfData => {
        const text = pdfParser.getRawTextContent();
        resolve(text);
      });
      pdfParser.loadPDF(resumePath);
    }).catch(err => {
      console.error('PDF parsing error (resume):', err);
      throw new Error('Failed to parse resume PDF');
    });

    // Extract JD or use profile
    let jdText = '';
    if (jdFile) {
      jdPath = path.join(tempDir, `jd-${Date.now()}.pdf`);
      const jdBuffer = Buffer.from(await jdFile.arrayBuffer());
      await fs.writeFile(jdPath, jdBuffer);

      jdText = await new Promise((resolve, reject) => {
        const pdfParser = new PDFParser();
        pdfParser.on('pdfParser_dataError', err => reject(err));
        pdfParser.on('pdfParser_dataReady', pdfData => {
          const text = pdfParser.getRawTextContent();
          resolve(text);
        });
        pdfParser.loadPDF(jdPath);
      }).catch(err => {
        console.error('PDF parsing error (JD):', err);
        throw new Error('Failed to parse JD PDF');
      });
    } else if (profile) {
      jdText = profile;
    } else {
      return NextResponse.json({ error: 'Job description (PDF) or profile selection is required' }, { status: 400 });
    }

    // Clean up temporary files
    try {
      await fs.unlink(resumePath);
      if (jdPath) {
        await fs.unlink(jdPath);
      }
    } catch (cleanupError) {
      console.warn('File cleanup failed:', cleanupError);
    }

    // Validate API key
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    // Initialize Gemini
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // Enhanced prompt for detailed analysis
    const prompt = `
You are an expert career analyst. Analyze the provided resume against the job description or job profile. Provide a comprehensive, structured response with the following sections:

Resume:
${resumeText}

Job Description/Profile:
${jdText}

**Output Format**:
1. **Overall Match Rating** (e.g., 8/10): Provide a score and a 2-3 sentence explanation of the fit.
2. **Strengths**: List 4-6 specific strengths in bullet points, focusing on skills, experience, or achievements that align with the job.
3. **Weaknesses**: List 3-5 gaps or areas where the resume does not meet job requirements.
4. **Skill Ratings**: For each key skill in the job description/profile, assign a rating (X/10) with a brief justification.
5. **Experience Alignment**: Analyze how well the candidate's work history matches the job (2-3 sentences).
6. **Education Relevance**: Evaluate the relevance of the candidate’s education to the job (1-2 sentences).
7. **Soft Skills Assessment**: Assess soft skills (e.g., communication, teamwork) if mentioned or inferable (2-3 sentences).
8. **Review Summary**: A 3-5 sentence paragraph summarizing the candidate’s fit and potential.
9. **Improvement Points**: Provide 5-7 actionable suggestions to improve the resume or candidate’s qualifications (e.g., certifications, projects, resume formatting).
10. **Career Path Suggestions**: Offer 2-3 long-term career development ideas based on the resume and job role.

Use clear, professional language. Ensure ratings and feedback are specific and tied to the provided texts. If the resume or JD text is incomplete or unclear, note assumptions and proceed with the analysis.
`;

    // Call Gemini API
    let analysis;
    try {
      const result = await model.generateContent(prompt);
      analysis = result.response.text();
    } catch (geminiError) {
      console.error('Gemini API error:', geminiError);
      return NextResponse.json({ error: 'Failed to process analysis with AI' }, { status: 500 });
    }

    return NextResponse.json({ result: analysis });
  } catch (error) {
    console.error('Server error:', error.message);
    return NextResponse.json({ error: error.message || 'Server error occurred' }, { status: 500 });
  }
}