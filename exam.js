const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const view = v => ['login','examView','result'].forEach(x => $(x).hidden = x !== v);
const MSG = {
  ALREADY_ATTEMPTED: 'This email has already attempted this exam.',
  INVALID_EMAIL: 'Enter a valid email address.',
  EXAM_NOT_AVAILABLE: 'This exam is not available right now.'
};
const errText = e => Object.keys(MSG).find(k => (e.message || '').includes(k)) ? MSG[Object.keys(MSG).find(k => e.message.includes(k))] : 'Something went wrong. Try again.';
let attemptId, answers = {}, ticker, submitting = false;

(async function init() {
  const { data, error } = await sb.from('exams').select('id,title,duration_minutes').eq('is_active', true).order('created_at', { ascending: false });
  if (error || !data.length) {
    $('exam').innerHTML = '<option value="">No exams open</option>'; $('startBtn').disabled = true; return;
  }
  $('exam').innerHTML = data.map(e => `<option value="${esc(e.id)}">${esc(e.title)} (${e.duration_minutes} min)</option>`).join('');
})();

$('loginForm').addEventListener('submit', async ev => {
  ev.preventDefault(); $('loginErr').textContent = ''; $('startBtn').disabled = true;
  const { data, error } = await sb.rpc('start_attempt', { p_exam_id: $('exam').value, p_email: $('email').value });
  $('startBtn').disabled = false;
  if (error) { $('loginErr').textContent = errText(error); return; }
  attemptId = data.attempt_id; answers = {};
  $('examTitle').textContent = data.title;
  $('questions').innerHTML = data.questions.map((q, i) => `
    <fieldset class="card q" style="border:1px solid var(--line)"><legend class="mute">Question ${i + 1} (${q.marks} mark${q.marks > 1 ? 's' : ''})</legend>
    <p>${esc(q.text)}</p>
    ${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" data-q="${esc(q.id)}" value="${j}"><span>${esc(o)}</span></label>`).join('')}
    </fieldset>`).join('');
  $('questions').onchange = e => {
    if (e.target.dataset.q) { answers[e.target.dataset.q] = +e.target.value; $('progress').textContent = `${Object.keys(answers).length} of ${data.questions.length} answered`; }
  };
  $('progress').textContent = `0 of ${data.questions.length} answered`;
  view('examView'); startTimer(new Date(data.ends_at), new Date(data.server_now) - Date.now());
});

function startTimer(end, offset) {
  const tick = () => {
    const ms = end - (Date.now() + offset), s = Math.max(0, Math.ceil(ms / 1000));
    $('timer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    $('timer').classList.toggle('low', s <= 60);
    if (s <= 0) submit(true);
  };
  tick(); ticker = setInterval(tick, 1000);
}

async function submit(auto) {
  if (submitting) return;
  if (!auto && !confirm('Submit your exam now? You cannot change answers afterwards.')) return;
  submitting = true; clearInterval(ticker); $('submitBtn').disabled = true;
  const { data, error } = await sb.rpc('submit_attempt', { p_attempt_id: attemptId, p_answers: answers });
  if (error) { $('examErr').textContent = 'Submit failed. Check your connection and try again.'; submitting = false; $('submitBtn').disabled = false; return; }
  window.removeEventListener('beforeunload', warn);
  $('score').textContent = `${data.score} / ${data.total}`; view('result');
}
$('submitBtn').onclick = () => submit(false);
const warn = e => { e.preventDefault(); e.returnValue = ''; };
window.addEventListener('beforeunload', warn);
