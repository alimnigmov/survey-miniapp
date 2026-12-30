import { validPack, emptyAnswer, choose, toggleOwn, validAnswer, buildPayload } from "./core.js";

const pack = window.__readSurveyPack?.();
delete window.__readSurveyPack;
const tg = window.Telegram?.WebApp;
const stage = document.querySelector("#stage");
const toast = document.querySelector("#toast");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = { step: -1, answers: validPack(pack) ? pack.q.map(emptyAnswer) : [], busy: false };
let toastTimer;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, className, action) {
  const node = element("button", className, text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

function announce(text) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.classList.add("visible");
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

function transition() {
  if (!reducedMotion) stage.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 290, easing: "cubic-bezier(.2,.7,.2,1)" });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function syncTelegramBack() {
  if (!tg?.BackButton) return;
  state.step >= 0 ? tg.BackButton.show() : tg.BackButton.hide();
}

function goBack() {
  if (state.busy || state.step < 0) return;
  state.step -= 1;
  render();
}

function confetti() {
  if (reducedMotion) return;
  const container = document.querySelector("#confetti");
  container.replaceChildren();
  for (let i = 0; i < 32; i += 1) {
    const piece = element("i", `confetti-piece color-${i % 4}`);
    piece.style.setProperty("--x", `${(i * 37) % 100}vw`);
    piece.style.setProperty("--delay", `${(i % 7) * .07}s`);
    piece.style.setProperty("--turn", `${(i % 2 ? 1 : -1) * (180 + i * 23)}deg`);
    container.append(piece);
  }
  setTimeout(() => container.replaceChildren(), 2700);
}

function progress() {
  const header = element("div", "progress-heading");
  header.append(element("span", "eyebrow", "ТВОЯ ИСТОРИЯ"), element("span", "counter", `${String(state.step + 1).padStart(2, "0")} / ${String(pack.q.length).padStart(2, "0")}`));
  const track = element("div", "progress-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", "Прогресс опроса");
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(pack.q.length));
  track.setAttribute("aria-valuenow", String(state.step + 1));
  const fill = element("span", "progress-fill");
  fill.style.width = `${(state.step + 1) / pack.q.length * 100}%`;
  track.append(fill);
  stage.append(header, track);
}

function renderIntro() {
  stage.append(element("div", "intro-art", "✳"), element("p", "eyebrow", "НЕБОЛЬШОЙ ПОВОД ВСПОМНИТЬ"), element("h1", "intro-title", "У каждого ответа — своя история."));
  stage.append(element("p", "intro-copy", pack.welcome || "Готова пройти небольшой опрос?"));
  const details = element("div", "intro-details");
  details.append(element("span", "pill", `${pack.q.length} вопросов`), element("span", "pill", "В своём темпе"));
  stage.append(details);
  const bottom = element("div", "intro-bottom");
  bottom.append(element("p", "consent", "Ответы получит автор опроса."), button("Начать опрос  ↗", "primary", () => { state.step = 0; tg?.enableClosingConfirmation?.(); render(); }));
  stage.append(bottom);
}

function renderQuestion() {
  const question = pack.q[state.step];
  const answer = state.answers[state.step];
  progress();
  stage.append(element("h1", "question-title", question.title), element("p", "question-hint", question.multiple ? "Можно выбрать несколько вариантов" : "Выбери один вариант"));
  const list = element("div", "options");
  list.setAttribute("role", question.multiple ? "group" : "radiogroup");
  list.setAttribute("aria-label", question.title);
  question.options.forEach((option, index) => {
    const selected = answer.s.includes(index);
    const node = button("", `option${selected ? " selected" : ""}`, () => {
      if (state.busy) return;
      state.answers[state.step] = choose(question, answer, index);
      tg?.HapticFeedback?.selectionChanged?.();
      render(false);
      if (state.step < 2) {
        state.busy = true;
        stage.querySelectorAll("button").forEach(b => b.disabled = true);
        if (question.feedback) announce(question.feedback);
        setTimeout(() => { state.busy = false; state.step += 1; render(); }, reducedMotion ? 150 : 750);
      }
    });
    node.setAttribute("role", question.multiple ? "checkbox" : "radio");
    node.setAttribute("aria-checked", String(selected));
    node.append(element("span", "option-label", option), element("span", `choice-mark${question.multiple ? " square" : ""}`, selected ? "✓" : ""));
    list.append(node);
  });
  if (question.custom) {
    const own = button("", `option custom-option${answer.own ? " selected" : ""}`, () => {
      state.answers[state.step] = toggleOwn(question, answer);
      render(false);
      if (state.answers[state.step].own) document.querySelector("textarea")?.focus();
    });
    own.setAttribute("aria-pressed", String(answer.own));
    own.append(element("span", "option-label", "Добавить свой ответ"), element("span", "custom-symbol", answer.own ? "✓" : "+"));
    list.append(own);
    if (answer.own) {
      const input = element("textarea", "custom-input");
      input.placeholder = "Твой ответ…";
      input.rows = 3;
      input.value = answer.t;
      input.setAttribute("aria-label", "Свой ответ");
      input.addEventListener("input", () => { answer.t = input.value; stage.querySelector(".next").disabled = !validAnswer(question, answer); });
      list.append(input);
    }
  }
  stage.append(list);
  const nav = element("div", "navigation");
  nav.append(button("←", "back-button", goBack));
  const next = button(state.step === pack.q.length - 1 ? "Завершить опрос  ↗" : "Далее  →", "primary next", () => {
    if (!validAnswer(question, state.answers[state.step]) || state.busy) return;
    state.step += 1;
    render();
  });
  next.disabled = !validAnswer(question, answer);
  nav.append(next);
  stage.append(nav);
}

function renderFinish() {
  stage.append(element("div", "finish-art", "✓"), element("p", "eyebrow", "ТВОЯ ИСТОРИЯ СОБРАНА"), element("h1", "finish-title", "Поздравляю!"));
  const badge = element("div", "score");
  badge.append(element("span", "score-number", "100"), element("span", "score-sign", "%"));
  stage.append(badge, element("p", "finish-copy", "Ты прошла опрос на 100%!\nСпасибо за участие!"), element("p", "consent", "Осталось отправить ответы автору."));
  const send = button("Отправить ответы  ↗", "primary send", () => {
    try {
      const data = buildPayload(pack, state.answers);
      if (!tg || tg.platform === "unknown" || typeof tg.sendData !== "function") throw new Error("Для отправки открой опрос кнопкой в Telegram.");
      send.disabled = true;
      send.textContent = "Отправляем…";
      tg.disableClosingConfirmation?.();
      tg.sendData(data);
    } catch (error) { announce(error.message); send.disabled = false; send.textContent = "Отправить ответы  ↗"; }
  });
  stage.append(send, button("← Вернуться к ответам", "text-button", goBack));
  confetti();
}

function render(animate = true) {
  stage.replaceChildren();
  if (!validPack(pack)) {
    stage.append(element("div", "intro-art", "✳"), element("h1", "intro-title", "Твой опрос ждёт в Telegram."), element("p", "intro-copy", "Открой бота, отправь /start и нажми «Начать опрос»."));
  } else if (state.step < 0) renderIntro();
  else if (state.step < pack.q.length) renderQuestion();
  else renderFinish();
  syncTelegramBack();
  if (animate) transition();
}

function theme() { document.documentElement.dataset.theme = tg?.colorScheme || "light"; }
tg?.ready?.();
tg?.expand?.();
tg?.BackButton?.onClick?.(goBack);
tg?.onEvent?.("themeChanged", theme);
theme();
render();
