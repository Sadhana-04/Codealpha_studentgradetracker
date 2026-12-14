'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8080;
const PUBLIC_DIR = path.resolve(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

let students = [];
let nextSequence = 101;

function round2(num) {
  return Math.round(num * 100) / 100;
}

function validateScore(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new Error('Score must be a number between 0 and 100.');
  }
  return round2(num);
}

function parseScoresInput(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw.map(validateScore);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    return trimmed.split(/[,\s]+/).filter(Boolean).map(validateScore);
  }
  throw new Error('Invalid scores format.');
}

function computeStudentView(student) {
  const scores = student.scores;
  if (scores.length === 0) {
    return {
      id: student.id,
      name: student.name,
      scores: [],
      average: 0,
      highest: 0,
      lowest: 0,
      letterGrade: 'N/A'
    };
  }
  const sum = scores.reduce((a, b) => a + b, 0);
  const average = round2(sum / scores.length);
  const highest = Math.max(...scores);
  const lowest = Math.min(...scores);
  let letterGrade = 'F';
  if (average >= 90) letterGrade = 'A';
  else if (average >= 80) letterGrade = 'B';
  else if (average >= 70) letterGrade = 'C';
  else if (average >= 60) letterGrade = 'D';

  return {
    id: student.id,
    name: student.name,
    scores: [...scores],
    average,
    highest,
    lowest,
    letterGrade
  };
}

function loadSampleData() {
  students = [
    { id: 'STU-101', name: 'Aarav Sharma', scores: [92, 88.5, 95, 91] },
    { id: 'STU-102', name: 'Maya Patel', scores: [84, 79.5, 86, 88] },
    { id: 'STU-103', name: 'Liam Chen', scores: [96, 98.5, 94, 97.5] },
    { id: 'STU-104', name: 'Sofia Rodriguez', scores: [73, 68.5, 75, 71] },
    { id: 'STU-105', name: 'Noah Williams', scores: [58, 62, 54.5, 61] }
  ];
  nextSequence = 106;
}

function clearAll() {
  students = [];
  nextSequence = 101;
}

function findStudent(id) {
  if (!id) return null;
  const target = id.trim().toLowerCase();
  return students.find((s) => s.id.toLowerCase() === target) || null;
}

function generateUniqueId() {
  let candidate;
  do {
    candidate = `STU-${nextSequence++}`;
  } while (findStudent(candidate));
  return candidate;
}

function truncate(str, max) {
  if (!str) return '';
  return str.length <= max ? str : `${str.slice(0, max - 3)}...`;
}

function generateTextReport(views) {
  const lines = [
    '=====================================================================',
    '                   STUDENT GRADE TRACKER - SUMMARY REPORT            ',
    '====================================================================='
  ];
  if (views.length === 0) {
    lines.push('No students recorded.');
    lines.push('=====================================================================');
    return lines.join('\n') + '\n';
  }

  lines.push(
    `${'ID'.padEnd(10)} ${'Name'.padEnd(22)} ${'Average'.padEnd(8)} ${'Highest'.padEnd(8)} ${'Lowest'.padEnd(8)} ${'Grade'.padEnd(6)}`
  );
  lines.push('---------------------------------------------------------------------');

  let sumAverages = 0;
  let scoredStudents = 0;
  let highestScore = -1;
  let highestStudent = 'N/A';
  let lowestScore = 101;
  let lowestStudent = 'N/A';
  let passingCount = 0;

  for (const s of views) {
    const hasScores = s.scores.length > 0;
    const avgStr = hasScores ? s.average.toFixed(2) : '-';
    const hiStr = hasScores ? s.highest.toFixed(2) : '-';
    const loStr = hasScores ? s.lowest.toFixed(2) : '-';
    lines.push(
      `${truncate(s.id, 10).padEnd(10)} ${truncate(s.name, 22).padEnd(22)} ${avgStr.padEnd(8)} ${hiStr.padEnd(8)} ${loStr.padEnd(8)} ${s.letterGrade.padEnd(6)}`
    );
    if (hasScores) {
      scoredStudents++;
      sumAverages += s.average;
      if (s.average >= 60) passingCount++;
      if (s.highest > highestScore) {
        highestScore = s.highest;
        highestStudent = s.name;
      }
      if (s.lowest < lowestScore) {
        lowestScore = s.lowest;
        lowestStudent = s.name;
      }
    }
  }

  lines.push('---------------------------------------------------------------------');
  lines.push(`Total Students  : ${views.length}`);
  if (scoredStudents > 0) {
    const classAvg = sumAverages / scoredStudents;
    const passRate = (passingCount * 100) / scoredStudents;
    lines.push(`Class Average   : ${classAvg.toFixed(2)}%`);
    lines.push(`Highest Score   : ${highestScore.toFixed(2)} (${highestStudent})`);
    lines.push(`Lowest Score    : ${lowestScore.toFixed(2)} (${lowestStudent})`);
    lines.push(`Pass Rate (>=60): ${passRate.toFixed(1)}% (${passingCount}/${scoredStudents})`);
  } else {
    lines.push('No scores entered yet.');
  }
  lines.push('=====================================================================');
  return lines.join('\n') + '\n';
}

function buildState() {
  const views = students.map(computeStudentView);
  let sumAverages = 0;
  let scoredStudents = 0;
  let totalScores = 0;
  let highestScore = 0;
  let highestStudent = '';
  let lowestScore = 0;
  let lowestStudent = '';
  let passingCount = 0;
  let hasAnyScore = false;
  const distribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };

  for (const s of views) {
    if (s.scores.length > 0) {
      scoredStudents++;
      totalScores += s.scores.length;
      sumAverages += s.average;
      if (s.average >= 60) passingCount++;
      if (distribution[s.letterGrade] !== undefined) {
        distribution[s.letterGrade]++;
      }
      if (!hasAnyScore || s.highest > highestScore) {
        highestScore = s.highest;
        highestStudent = s.name;
      }
      if (!hasAnyScore || s.lowest < lowestScore) {
        lowestScore = s.lowest;
        lowestStudent = s.name;
      }
      hasAnyScore = true;
    }
  }

  const classAverage = scoredStudents > 0 ? round2(sumAverages / scoredStudents) : 0;
  const passRate = scoredStudents > 0 ? Math.round((passingCount * 1000) / scoredStudents) / 10 : 0;

  return {
    students: views,
    summary: {
      totalStudents: views.length,
      scoredStudents,
      totalScores,
      classAverage,
      highestScore: hasAnyScore ? highestScore : 0,
      highestStudent,
      lowestScore: hasAnyScore ? lowestScore : 0,
      lowestStudent,
      passRate,
      distribution
    },
    textReport: generateTextReport(views)
  };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let reqPath = pathname === '/' ? '/index.html' : pathname;
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  const relative = reqPath.replace(/^\/+/, '');
  let resolved = path.resolve(PUBLIC_DIR, relative);
  if (!resolved.startsWith(PUBLIC_DIR) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    resolved = path.join(PUBLIC_DIR, 'index.html');
  }
  if (!fs.existsSync(resolved)) {
    res.writeHead(404);
    return res.end('404 Not Found');
  }
  const ext = path.extname(resolved).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': 'no-cache'
  });
  if (req.method === 'HEAD') {
    return res.end();
  }
  fs.createReadStream(resolved).pipe(res);
}

loadSampleData();

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  if (pathname.startsWith('/api/')) {
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      return res.end();
    }

    try {
      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, { status: 'ok', backend: 'node', storage: 'Array' });
      }
      if ((pathname === '/api/students' || pathname === '/api/report') && method === 'GET') {
        return sendJson(res, 200, buildState());
      }
      if (pathname === '/api/students' && method === 'POST') {
        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name) return sendJson(res, 400, { error: 'Student name is required.' });
        let id = typeof body.id === 'string' ? body.id.trim() : '';
        if (!id) {
          id = generateUniqueId();
        } else if (findStudent(id)) {
          return sendJson(res, 400, { error: `A student with ID '${id}' already exists.` });
        }
        const scores = parseScoresInput(body.scores);
        const created = { id, name, scores };
        students.push(created);
        return sendJson(res, 201, { student: computeStudentView(created), state: buildState() });
      }
      if (pathname === '/api/students/reset' && method === 'POST') {
        const mode = parsedUrl.searchParams.get('mode');
        if (mode === 'empty') clearAll();
        else loadSampleData();
        return sendJson(res, 200, buildState());
      }
      if (pathname.startsWith('/api/students/')) {
        const remainder = pathname.slice('/api/students/'.length);
        if (remainder.endsWith('/scores') && method === 'POST') {
          const id = decodeURIComponent(remainder.slice(0, -'/scores'.length));
          const student = findStudent(id);
          if (!student) return sendJson(res, 404, { error: 'Student not found.' });
          const body = await readJsonBody(req);
          if (body.score === undefined || body.score === null || body.score === '') {
            return sendJson(res, 400, { error: "Numeric 'score' field is required." });
          }
          student.scores.push(validateScore(body.score));
          return sendJson(res, 200, { student: computeStudentView(student), state: buildState() });
        }
        const id = decodeURIComponent(remainder);
        if (method === 'PUT') {
          const student = findStudent(id);
          if (!student) return sendJson(res, 404, { error: 'Student not found.' });
          const body = await readJsonBody(req);
          if (body.name !== undefined) {
            const clean = String(body.name).trim();
            if (!clean) return sendJson(res, 400, { error: 'Student name cannot be empty.' });
            student.name = clean;
          }
          if (body.scores !== undefined) {
            student.scores = parseScoresInput(body.scores);
          }
          return sendJson(res, 200, { student: computeStudentView(student), state: buildState() });
        }
        if (method === 'DELETE') {
          const idx = students.findIndex((s) => s.id.toLowerCase() === id.trim().toLowerCase());
          if (idx === -1) return sendJson(res, 404, { error: 'Student not found.' });
          students.splice(idx, 1);
          return sendJson(res, 200, buildState());
        }
      }
      return sendJson(res, 404, { error: 'Endpoint not found.' });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid request.' });
    }
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405);
    return res.end('Method Not Allowed');
  }
  return serveStatic(req, res, pathname);
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log('==================================================');
    console.log(' Student Grade Tracker (Node.js Server) Running');
    console.log(` Local URL : http://localhost:${PORT}`);
    console.log(` Network   : http://0.0.0.0:${PORT}`);
    console.log(` Public Dir: ${PUBLIC_DIR}`);
    console.log('==================================================');
  });
}

module.exports = { server, buildState, loadSampleData, clearAll };
