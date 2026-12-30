export function validPack(pack) {
  return pack?.v === 2 && typeof pack.session === "string" && pack.session.length >= 16
    && Array.isArray(pack.q) && pack.q.length > 0 && pack.q.length <= 20
    && pack.q.every(q => typeof q.title === "string" && Array.isArray(q.options)
      && q.options.length > 0 && q.options.every(item => typeof item === "string")
      && typeof q.multiple === "boolean" && typeof q.custom === "boolean");
}

export function emptyAnswer() { return { s: [], t: "", own: false }; }

export function choose(question, answer, index) {
  if (!Number.isInteger(index) || index < 0 || index >= question.options.length) return answer;
  if (!question.multiple) return { ...answer, s: [index], own: false };
  const selected = answer.s.includes(index) ? answer.s.filter(i => i !== index) : [...answer.s, index];
  return { ...answer, s: selected.sort((a, b) => a - b) };
}

export function toggleOwn(question, answer) {
  if (!question.custom) return answer;
  return { ...answer, own: !answer.own, s: question.multiple ? answer.s : [] };
}

export function validAnswer(question, answer) {
  if (!answer || !Array.isArray(answer.s) || typeof answer.t !== "string") return false;
  if (answer.s.some(i => !Number.isInteger(i) || i < 0 || i >= question.options.length)
      || new Set(answer.s).size !== answer.s.length) return false;
  if (answer.own && (!question.custom || !answer.t.trim())) return false;
  const count = answer.s.length + (answer.own && answer.t.trim() ? 1 : 0);
  return question.multiple ? count > 0 : count === 1;
}

export function buildPayload(pack, answers) {
  if (!validPack(pack) || answers.length !== pack.q.length
      || !pack.q.every((q, i) => validAnswer(q, answers[i]))) throw new Error("Ответь на каждый вопрос.");
  const data = JSON.stringify({ v: pack.v, session: pack.session,
    a: answers.map(answer => ({ s: answer.s, t: answer.own ? answer.t.trim() : "" })) });
  if (new TextEncoder().encode(data).length > 4096) throw new Error("Сократи свой ответ, чтобы отправить опрос.");
  return data;
}
