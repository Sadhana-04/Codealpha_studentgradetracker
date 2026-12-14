(() => {
  'use strict';

  const STORAGE_KEY = 'student_grade_tracker_v1';

  const SAMPLE_STUDENTS = [
    { id: 'STU-101', name: 'Aarav Sharma', scores: [92, 88.5, 95, 91] },
    { id: 'STU-102', name: 'Maya Patel', scores: [84, 79.5, 86, 88] },
    { id: 'STU-103', name: 'Liam Chen', scores: [96, 98.5, 94, 97.5] },
    { id: 'STU-104', name: 'Sofia Rodriguez', scores: [73, 68.5, 75, 71] },
    { id: 'STU-105', name: 'Noah Williams', scores: [58, 62, 54.5, 61] }
  ];

  let useServerApi = false;
  let serverLabel = 'Static Web Mode';
  let currentState = null;

  // DOM References
  const modeBadge = document.getElementById('modeBadge');
  const toastEl = document.getElementById('toast');
  const kpiAverage = document.getElementById('kpiAverage');
  const kpiAvgGrade = document.getElementById('kpiAvgGrade');
  const kpiTotalScores = document.getElementById('kpiTotalScores');
  const kpiHighest = document.getElementById('kpiHighest');
  const kpiHighestStudent = document.getElementById('kpiHighestStudent');
  const kpiLowest = document.getElementById('kpiLowest');
  const kpiLowestStudent = document.getElementById('kpiLowestStudent');
  const kpiStudents = document.getElementById('kpiStudents');
  const kpiPassRate = document.getElementById('kpiPassRate');
  const distributionChart = document.getElementById('distributionChart');

  const addStudentForm = document.getElementById('addStudentForm');
  const formError = document.getElementById('formError');
  const studentNameInput = document.getElementById('studentName');
  const studentIdInput = document.getElementById('studentId');
  const studentScoresInput = document.getElementById('studentScores');

  const searchInput = document.getElementById('searchInput');
  const gradeFilter = document.getElementById('gradeFilter');
  const sortBy = document.getElementById('sortBy');
  const rosterBody = document.getElementById('rosterBody');
  const rosterCount = document.getElementById('rosterCount');
  const emptyState = document.getElementById('emptyState');

  // Modals
  const scoreModal = document.getElementById('scoreModal');
  const addScoreForm = document.getElementById('addScoreForm');
  const scoreModalStudentId = document.getElementById('scoreModalStudentId');
  const scoreModalSubtitle = document.getElementById('scoreModalSubtitle');
  const newScoreInput = document.getElementById('newScoreInput');
  const scoreModalError = document.getElementById('scoreModalError');

  const editModal = document.getElementById('editModal');
  const editStudentForm = document.getElementById('editStudentForm');
  const editStudentId = document.getElementById('editStudentId');
  const editStudentName = document.getElementById('editStudentName');
  const editStudentScores = document.getElementById('editStudentScores');
  const editModalError = document.getElementById('editModalError');

  const reportModal = document.getElementById('reportModal');
  const reportTextEl = document.getElementById('reportText');

  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function parseScoresString(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return [];
    const tokens = trimmed.split(/[,\s]+/).filter(Boolean);
    const parsed = [];
    for (const token of tokens) {
      const num = Number(token);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        throw new Error(`Invalid score "${token}". Scores must be numbers from 0 to 100.`);
      }
      parsed.push(round2(num));
    }
    return parsed;
  }

  function letterFromAvg(avg, hasScores) {
    if (!hasScores) return 'N/A';
    if (avg >= 90) return 'A';
    if (avg >= 80) return 'B';
    if (avg >= 70) return 'C';
    if (avg >= 60) return 'D';
    return 'F';
  }

  function gradeClass(letter) {
    switch (letter) {
      case 'A': return 'grade-a';
      case 'B': return 'grade-b';
      case 'C': return 'grade-c';
      case 'D': return 'grade-d';
      case 'F': return 'grade-f';
      default: return 'grade-na';
    }
  }

  // --- Browser LocalStorage Fallback (used on GitHub Pages / static hosting) ---
  function readLocalRoster() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore corrupted storage
    }
    const initial = SAMPLE_STUDENTS.map((s) => ({ ...s, scores: [...s.scores] }));
    writeLocalRoster(initial);
    return initial;
  }

  function writeLocalRoster(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
  }

  function buildLocalState(rawList) {
    const views = rawList.map((s) => {
      const scores = Array.isArray(s.scores) ? s.scores : [];
      if (scores.length === 0) {
        return { id: s.id, name: s.name, scores: [], average: 0, highest: 0, lowest: 0, letterGrade: 'N/A' };
      }
      const sum = scores.reduce((a, b) => a + b, 0);
      const average = round2(sum / scores.length);
      return {
        id: s.id,
        name: s.name,
        scores: [...scores],
        average,
        highest: Math.max(...scores),
        lowest: Math.min(...scores),
        letterGrade: letterFromAvg(average, true)
      };
    });

    let sumAvgs = 0;
    let scoredStudents = 0;
    let totalScores = 0;
    let highestScore = 0;
    let highestStudent = '';
    let lowestScore = 0;
    let lowestStudent = '';
    let passingCount = 0;
    let hasAny = false;
    const distribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };

    for (const v of views) {
      if (v.scores.length > 0) {
        scoredStudents++;
        totalScores += v.scores.length;
        sumAvgs += v.average;
        if (v.average >= 60) passingCount++;
        if (distribution[v.letterGrade] !== undefined) distribution[v.letterGrade]++;
        if (!hasAny || v.highest > highestScore) {
          highestScore = v.highest;
          highestStudent = v.name;
        }
        if (!hasAny || v.lowest < lowestScore) {
          lowestScore = v.lowest;
          lowestStudent = v.name;
        }
        hasAny = true;
      }
    }

    const classAverage = scoredStudents > 0 ? round2(sumAvgs / scoredStudents) : 0;
    const passRate = scoredStudents > 0 ? Math.round((passingCount * 1000) / scoredStudents) / 10 : 0;

    return {
      students: views,
      summary: {
        totalStudents: views.length,
        scoredStudents,
        totalScores,
        classAverage,
        highestScore: hasAny ? highestScore : 0,
        highestStudent,
        lowestScore: hasAny ? lowestScore : 0,
        lowestStudent,
        passRate,
        distribution
      },
      textReport: buildLocalTextReport(views, {
        scoredStudents,
        classAverage,
        highestScore,
        highestStudent,
        lowestScore,
        lowestStudent,
        passRate,
        passingCount
      })
    };
  }

  function buildLocalTextReport(views, meta) {
    const trunc = (str, n) => (str.length <= n ? str : `${str.slice(0, n - 3)}...`);
    const lines = [
      '=====================================================================',
      '                   STUDENT GRADE TRACKER - SUMMARY REPORT            ',
      '====================================================================='
    ];
    if (views.length === 0) {
      lines.push('No students recorded.');
      lines.push('=====================================================================');
      return lines.join('\n');
    }
    lines.push(`${'ID'.padEnd(10)} ${'Name'.padEnd(22)} ${'Average'.padEnd(8)} ${'Highest'.padEnd(8)} ${'Lowest'.padEnd(8)} Grade`);
    lines.push('---------------------------------------------------------------------');
    for (const s of views) {
      const has = s.scores.length > 0;
      lines.push(
        `${trunc(s.id, 10).padEnd(10)} ${trunc(s.name, 22).padEnd(22)} ${(has ? s.average.toFixed(2) : '-').padEnd(8)} ${(has ? s.highest.toFixed(2) : '-').padEnd(8)} ${(has ? s.lowest.toFixed(2) : '-').padEnd(8)} ${s.letterGrade}`
      );
    }
    lines.push('---------------------------------------------------------------------');
    lines.push(`Total Students  : ${views.length}`);
    if (meta.scoredStudents > 0) {
      lines.push(`Class Average   : ${meta.classAverage.toFixed(2)}%`);
      lines.push(`Highest Score   : ${meta.highestScore.toFixed(2)} (${meta.highestStudent})`);
      lines.push(`Lowest Score    : ${meta.lowestScore.toFixed(2)} (${meta.lowestStudent})`);
      lines.push(`Pass Rate (>=60): ${meta.passRate.toFixed(1)}% (${meta.passingCount}/${meta.scoredStudents})`);
    } else {
      lines.push('No scores entered yet.');
    }
    lines.push('=====================================================================');
    return lines.join('\n');
  }

  // --- Data Transport Layer ---
  async function apiRequest(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function initBackend() {
    try {
      const health = await apiRequest('/api/health');
      if (health && health.status === 'ok') {
        useServerApi = true;
        const label = health.backend === 'java' ? 'Java Server Connected' : 'Node Server Connected';
        serverLabel = label;
        modeBadge.textContent = label;
        modeBadge.className = 'mode-badge connected';
        currentState = await apiRequest('/api/students');
        render();
        return;
      }
    } catch {
      // Fall back to static/browser mode (GitHub Pages or file://)
    }
    useServerApi = false;
    serverLabel = 'Browser Mode (Static)';
    modeBadge.textContent = serverLabel;
    modeBadge.className = 'mode-badge static';
    currentState = buildLocalState(readLocalRoster());
    render();
  }

  async function addStudent(id, name, scores) {
    if (useServerApi) {
      const res = await apiRequest('/api/students', {
        method: 'POST',
        body: JSON.stringify({ id, name, scores })
      });
      currentState = res.state;
    } else {
      const list = readLocalRoster();
      let cleanId = id.trim();
      if (!cleanId) {
        let seq = 101 + list.length;
        while (list.some((s) => s.id.toLowerCase() === `stu-${seq}`)) seq++;
        cleanId = `STU-${seq}`;
      } else if (list.some((s) => s.id.toLowerCase() === cleanId.toLowerCase())) {
        throw new Error(`A student with ID '${cleanId}' already exists.`);
      }
      list.push({ id: cleanId, name: name.trim(), scores });
      writeLocalRoster(list);
      currentState = buildLocalState(list);
    }
    render();
  }

  async function appendScore(id, score) {
    if (useServerApi) {
      const res = await apiRequest(`/api/students/${encodeURIComponent(id)}/scores`, {
        method: 'POST',
        body: JSON.stringify({ score })
      });
      currentState = res.state;
    } else {
      const list = readLocalRoster();
      const target = list.find((s) => s.id.toLowerCase() === id.toLowerCase());
      if (!target) throw new Error('Student not found.');
      target.scores.push(round2(score));
      writeLocalRoster(list);
      currentState = buildLocalState(list);
    }
    render();
  }

  async function updateStudent(id, name, scores) {
    if (useServerApi) {
      const res = await apiRequest(`/api/students/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ name, scores })
      });
      currentState = res.state;
    } else {
      const list = readLocalRoster();
      const target = list.find((s) => s.id.toLowerCase() === id.toLowerCase());
      if (!target) throw new Error('Student not found.');
      target.name = name.trim();
      target.scores = scores;
      writeLocalRoster(list);
      currentState = buildLocalState(list);
    }
    render();
  }

  async function deleteStudent(id) {
    if (useServerApi) {
      currentState = await apiRequest(`/api/students/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
    } else {
      const list = readLocalRoster().filter((s) => s.id.toLowerCase() !== id.toLowerCase());
      writeLocalRoster(list);
      currentState = buildLocalState(list);
    }
    render();
  }

  async function resetStudents(mode) {
    if (useServerApi) {
      currentState = await apiRequest(`/api/students/reset?mode=${encodeURIComponent(mode)}`, {
        method: 'POST'
      });
    } else {
      const next = mode === 'empty'
        ? []
        : SAMPLE_STUDENTS.map((s) => ({ ...s, scores: [...s.scores] }));
      writeLocalRoster(next);
      currentState = buildLocalState(next);
    }
    render();
  }

  // --- Rendering ---
  function render() {
    if (!currentState) return;
    renderSummary(currentState.summary);
    renderDistribution(currentState.summary);
    renderRoster(currentState.students);
  }

  function renderSummary(summary) {
    const hasScores = summary.scoredStudents > 0;
    kpiAverage.textContent = `${summary.classAverage.toFixed(2)}%`;
    const avgLetter = letterFromAvg(summary.classAverage, hasScores);
    kpiAvgGrade.textContent = avgLetter;
    kpiAvgGrade.className = `grade-pill ${gradeClass(avgLetter)}`;
    kpiTotalScores.textContent = `${summary.totalScores} grade${summary.totalScores === 1 ? '' : 's'} recorded`;

    kpiHighest.textContent = hasScores ? summary.highestScore.toFixed(2).replace(/\.00$/, '') : '--';
    kpiHighestStudent.textContent = hasScores ? `Scored by ${summary.highestStudent}` : 'No scores yet';

    kpiLowest.textContent = hasScores ? summary.lowestScore.toFixed(2).replace(/\.00$/, '') : '--';
    kpiLowestStudent.textContent = hasScores ? `Scored by ${summary.lowestStudent}` : 'No scores yet';

    kpiStudents.textContent = String(summary.totalStudents);
    kpiPassRate.textContent = `Pass rate (>=60): ${summary.passRate.toFixed(1)}%`;
  }

  function renderDistribution(summary) {
    const total = Math.max(summary.scoredStudents, 1);
    const grades = [
      { key: 'A', label: 'A (90+)', cls: 'grade-a' },
      { key: 'B', label: 'B (80-89)', cls: 'grade-b' },
      { key: 'C', label: 'C (70-79)', cls: 'grade-c' },
      { key: 'D', label: 'D (60-69)', cls: 'grade-d' },
      { key: 'F', label: 'F (<60)', cls: 'grade-f' }
    ];

    distributionChart.innerHTML = '';
    for (const g of grades) {
      const count = summary.distribution[g.key] || 0;
      const pct = summary.scoredStudents > 0 ? Math.round((count / total) * 100) : 0;

      const row = document.createElement('div');
      row.className = 'dist-row';

      const label = document.createElement('span');
      label.className = 'dist-label';
      label.textContent = g.label;

      const track = document.createElement('div');
      track.className = 'dist-track';
      const fill = document.createElement('div');
      fill.className = `dist-fill ${g.cls}`;
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      const countEl = document.createElement('span');
      countEl.className = 'dist-count';
      countEl.textContent = `${count} (${pct}%)`;

      row.append(label, track, countEl);
      distributionChart.appendChild(row);
    }
  }

  function getFilteredAndSortedStudents(students) {
    const query = searchInput.value.trim().toLowerCase();
    const grade = gradeFilter.value;
    const sort = sortBy.value;

    let list = students.filter((s) => {
      const matchesQuery = !query || s.name.toLowerCase().includes(query) || s.id.toLowerCase().includes(query);
      const matchesGrade = grade === 'ALL' || s.letterGrade === grade;
      return matchesQuery && matchesGrade;
    });

    if (sort === 'name-asc') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'avg-desc') {
      list = [...list].sort((a, b) => b.average - a.average);
    } else if (sort === 'avg-asc') {
      list = [...list].sort((a, b) => a.average - b.average);
    } else if (sort === 'hi-desc') {
      list = [...list].sort((a, b) => b.highest - a.highest);
    }
    return list;
  }

  function renderRoster(allStudents) {
    const list = getFilteredAndSortedStudents(allStudents);
    rosterCount.textContent = `Showing ${list.length} of ${allStudents.length} student${allStudents.length === 1 ? '' : 's'}`;
    rosterBody.innerHTML = '';

    if (list.length === 0) {
      emptyState.hidden = false;
      return;
    }
    emptyState.hidden = true;

    for (const s of list) {
      const tr = document.createElement('tr');
      const hasScores = s.scores.length > 0;

      // Student cell
      const tdStudent = document.createElement('td');
      const nameDiv = document.createElement('div');
      nameDiv.className = 'student-name';
      nameDiv.textContent = s.name;
      const idDiv = document.createElement('div');
      idDiv.className = 'student-id';
      idDiv.textContent = s.id;
      tdStudent.append(nameDiv, idDiv);

      // Scores cell
      const tdScores = document.createElement('td');
      const scoresWrap = document.createElement('div');
      scoresWrap.className = 'scores-wrap';
      if (hasScores) {
        for (const sc of s.scores) {
          const chip = document.createElement('span');
          chip.className = 'score-chip';
          chip.textContent = String(sc);
          scoresWrap.appendChild(chip);
        }
      } else {
        const emptyChip = document.createElement('span');
        emptyChip.className = 'panel-hint';
        emptyChip.textContent = 'No scores';
        scoresWrap.appendChild(emptyChip);
      }
      tdScores.appendChild(scoresWrap);

      // Numeric stats
      const tdAvg = document.createElement('td');
      tdAvg.className = 'num';
      tdAvg.textContent = hasScores ? s.average.toFixed(2) : '--';

      const tdHi = document.createElement('td');
      tdHi.className = 'num';
      tdHi.textContent = hasScores ? String(s.highest) : '--';

      const tdLo = document.createElement('td');
      tdLo.className = 'num';
      tdLo.textContent = hasScores ? String(s.lowest) : '--';

      // Grade pill
      const tdGrade = document.createElement('td');
      const pill = document.createElement('span');
      pill.className = `grade-pill ${gradeClass(s.letterGrade)}`;
      pill.textContent = s.letterGrade;
      tdGrade.appendChild(pill);

      // Actions
      const tdActions = document.createElement('td');
      tdActions.className = 'actions-col';

      const btnAdd = document.createElement('button');
      btnAdd.type = 'button';
      btnAdd.className = 'btn btn-secondary btn-sm';
      btnAdd.textContent = '+ Score';
      btnAdd.addEventListener('click', () => openScoreModal(s));

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'btn btn-ghost btn-sm';
      btnEdit.textContent = 'Edit';
      btnEdit.addEventListener('click', () => openEditModal(s));

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-danger-ghost btn-sm';
      btnDel.textContent = 'Delete';
      btnDel.addEventListener('click', async () => {
        try {
          await deleteStudent(s.id);
          showToast(`Removed ${s.name}`);
        } catch (err) {
          showToast(err.message);
        }
      });

      tdActions.append(btnAdd, ' ', btnEdit, ' ', btnDel);
      tr.append(tdStudent, tdScores, tdAvg, tdHi, tdLo, tdGrade, tdActions);
      rosterBody.appendChild(tr);
    }
  }

  // --- Modals & Actions ---
  function openModal(modal) {
    modal.hidden = false;
  }

  function closeModal(modal) {
    modal.hidden = true;
  }

  function openScoreModal(student) {
    scoreModalStudentId.value = student.id;
    scoreModalSubtitle.textContent = `Adding a new score for ${student.name} (${student.id})`;
    newScoreInput.value = '';
    scoreModalError.textContent = '';
    openModal(scoreModal);
    newScoreInput.focus();
  }

  function openEditModal(student) {
    editStudentId.value = student.id;
    editStudentName.value = student.name;
    editStudentScores.value = student.scores.join(', ');
    editModalError.textContent = '';
    openModal(editModal);
    editStudentName.focus();
  }

  function openReportModal() {
    if (!currentState) return;
    reportTextEl.textContent = currentState.textReport;
    openModal(reportModal);
  }

  function exportCsv() {
    if (!currentState || currentState.students.length === 0) {
      showToast('No student data to export.');
      return;
    }
    const escapeCsv = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = [['Student ID', 'Name', 'Scores', 'Average', 'Highest', 'Lowest', 'Letter Grade']];
    for (const s of currentState.students) {
      rows.push([
        s.id,
        s.name,
        s.scores.join('; '),
        s.scores.length ? s.average.toFixed(2) : '',
        s.scores.length ? s.highest : '',
        s.scores.length ? s.lowest : '',
        s.letterGrade
      ]);
    }
    const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'student-grades-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported student-grades-report.csv');
  }

  // --- Event Listeners ---
  addStudentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.textContent = '';
    const name = studentNameInput.value.trim();
    const id = studentIdInput.value.trim();
    const rawScores = studentScoresInput.value;

    if (!name) {
      formError.textContent = 'Please enter a student name.';
      studentNameInput.focus();
      return;
    }

    try {
      const scores = parseScoresString(rawScores);
      await addStudent(id, name, scores);
      addStudentForm.reset();
      showToast(`Added ${name}`);
    } catch (err) {
      formError.textContent = err.message;
    }
  });

  addScoreForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    scoreModalError.textContent = '';
    const id = scoreModalStudentId.value;
    const val = Number(newScoreInput.value);
    if (newScoreInput.value === '' || !Number.isFinite(val) || val < 0 || val > 100) {
      scoreModalError.textContent = 'Please enter a valid score between 0 and 100.';
      return;
    }
    try {
      await appendScore(id, val);
      closeModal(scoreModal);
      showToast('Score added');
    } catch (err) {
      scoreModalError.textContent = err.message;
    }
  });

  editStudentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    editModalError.textContent = '';
    const id = editStudentId.value;
    const name = editStudentName.value.trim();
    if (!name) {
      editModalError.textContent = 'Student name cannot be empty.';
      return;
    }
    try {
      const scores = parseScoresString(editStudentScores.value);
      await updateStudent(id, name, scores);
      closeModal(editModal);
      showToast(`Updated ${name}`);
    } catch (err) {
      editModalError.textContent = err.message;
    }
  });

  searchInput.addEventListener('input', () => renderRoster(currentState ? currentState.students : []));
  gradeFilter.addEventListener('change', () => renderRoster(currentState ? currentState.students : []));
  sortBy.addEventListener('change', () => renderRoster(currentState ? currentState.students : []));

  document.getElementById('btnLoadSample').addEventListener('click', async () => {
    await resetStudents('sample');
    showToast('Sample students loaded');
  });

  document.getElementById('btnEmptySample').addEventListener('click', async () => {
    searchInput.value = '';
    gradeFilter.value = 'ALL';
    await resetStudents('sample');
    showToast('Sample students loaded');
  });

  document.getElementById('btnClearAll').addEventListener('click', async () => {
    await resetStudents('empty');
    showToast('All student records cleared');
  });

  document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
  document.getElementById('btnReport').addEventListener('click', openReportModal);

  document.getElementById('btnCopyReport').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(reportTextEl.textContent);
      showToast('Summary report copied to clipboard');
    } catch {
      showToast('Copy failed — please select and copy the text manually');
    }
  });

  document.getElementById('btnDownloadReport').addEventListener('click', () => {
    const blob = new Blob([reportTextEl.textContent], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'summary-report.txt';
    link.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('btnPrintReport').addEventListener('click', () => window.print());

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-close'));
      if (target) closeModal(target);
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal(scoreModal);
      closeModal(editModal);
      closeModal(reportModal);
    }
  });

  initBackend();
})();
