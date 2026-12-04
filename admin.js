const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let exams = [], results = [];

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return show(false);
  const { data } = await sb.from('admins').select('user_id').maybeSingle();
  if (!data) { await sb.auth.signOut(); $('loginErr').textContent = 'This account is not an admin.'; return show(false); }
  show(true); loadExams();
}
const show = on => { $('loginV').hidden = on; $('app').hidden = !on; };

$('loginForm').onsubmit = async e => {
  e.preventDefault(); $('loginErr').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('em').value, password: $('pw').value });
  if (error) { $('loginErr').textContent = 'Wrong email or password.'; return; }
  boot();
};
$('logout').onclick = async () => { await sb.auth.signOut(); show(false); };

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  ['exams', 'questions', 'results'].forEach(t => $('t-' + t).hidden = t !== b.dataset.t);
  if (b.dataset.t === 'questions') loadQuestions();
  if (b.dataset.t === 'results') loadResults();
});

async function loadExams() {
  const { data } = await sb.from('exams').select('*').order('created_at', { ascending: false });
  exams = data || [];
  $('examRows').innerHTML = exams.map(x => `<tr><td>${esc(x.title)}</td><td>${x.duration_minutes}</td>
    <td>${x.is_active ? '<b style="color:var(--ok)">Open</b>' : 'Closed'}</td>
    <td class="row"><button class="ghost" data-act="toggle" data-id="${x.id}">${x.is_active ? 'Close' : 'Open'}</button>
    <button class="danger" data-act="del" data-id="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="4" class="mute">No exams yet. Create one above.</td></tr>';
  const opts = exams.map(x => `<option value="${x.id}">${esc(x.title)}</option>`).join('');
  document.querySelectorAll('.sel').forEach(s => { const v = s.value; s.innerHTML = opts; if (v) s.value = v; });
}
$('examForm').onsubmit = async e => {
  e.preventDefault();
  await sb.from('exams').insert({ title: $('xt').value.trim(), duration_minutes: +$('xd').value });
  $('xt').value = ''; loadExams();
};
$('examRows').onclick = async e => {
  const { act, id } = e.target.dataset; if (!act) return;
  if (act === 'toggle') { const x = exams.find(v => v.id === id); await sb.from('exams').update({ is_active: !x.is_active }).eq('id', id); }
  if (act === 'del' && confirm('Delete this exam with all questions and results?')) await sb.from('exams').delete().eq('id', id);
  loadExams();
};

async function loadQuestions() {
  const id = $('selQ').value; if (!id) { $('qList').innerHTML = ''; return; }
  const { data } = await sb.from('questions').select('*').eq('exam_id', id).order('position').order('id');
  $('qList').innerHTML = (data || []).map((q, i) => `<div class="card"><b>${i + 1}. ${esc(q.text)}</b>
    <ol>${q.options.map((o, j) => `<li ${j === q.correct_index ? 'style="color:var(--ok);font-weight:700"' : ''}>${esc(o)}</li>`).join('')}</ol>
    <div class="row"><span class="mute">${q.marks} mark(s)</span><button class="danger" data-id="${q.id}">Delete</button></div></div>`).join('') || '<p class="mute">No questions yet.</p>';
}
$('selQ').onchange = loadQuestions;
$('qForm').onsubmit = async e => {
  e.preventDefault(); $('qErr').textContent = '';
  const options = $('qo').value.split('\n').map(s => s.trim()).filter(Boolean), c = +$('qc').value - 1;
  if (options.length < 2 || c < 0 || c >= options.length) { $('qErr').textContent = 'Add at least 2 options and pick a valid correct number.'; return; }
  const { count } = await sb.from('questions').select('*', { count: 'exact', head: true }).eq('exam_id', $('selQ').value);
  const { error } = await sb.from('questions').insert({ exam_id: $('selQ').value, text: $('qt').value.trim(), options, correct_index: c, marks: +$('qm').value, position: count || 0 });
  if (error) { $('qErr').textContent = error.message; return; }
  $('qt').value = ''; $('qo').value = ''; loadQuestions();
};
$('qList').onclick = async e => {
  const id = e.target.dataset.id; if (!id || !confirm('Delete this question?')) return;
  await sb.from('questions').delete().eq('id', id); loadQuestions();
};

async function loadResults() {
  const id = $('selR').value; if (!id) return;
  const { data } = await sb.from('attempts').select('*').eq('exam_id', id).order('started_at', { ascending: false });
  results = data || [];
  const f = d => d ? new Date(d).toLocaleString() : '—';
  $('resRows').innerHTML = results.map(r => `<tr><td>${esc(r.email)}</td><td>${f(r.started_at)}</td><td>${r.submitted_at ? f(r.submitted_at) : '<span class="mute">Not submitted</span>'}</td>
    <td>${r.submitted_at ? `${r.score} / ${r.total}` : '—'}</td><td><button class="ghost" data-id="${r.id}">Allow retake</button></td></tr>`).join('') || '<tr><td colspan="5" class="mute">No attempts yet.</td></tr>';
}
$('selR').onchange = loadResults;
$('resRows').onclick = async e => {
  const id = e.target.dataset.id; if (!id || !confirm('Delete this attempt so the student can retake the exam?')) return;
  await sb.from('attempts').delete().eq('id', id); loadResults();
};
$('csv').onclick = () => {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['email', 'started_at', 'submitted_at', 'score', 'total'], ...results.map(r => [r.email, r.started_at, r.submitted_at, r.score, r.total])];
  const url = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'results.csv' }).click(); URL.revokeObjectURL(url);
};
boot();
