/* NextGame — ЛР9. Клієнтська валідація форми зворотного зв'язку.
   Без сторонніх бібліотек. Логіка розділена на три частини:
   1) правила (RegEx + функції validate*, які лише повертають текст помилки);
   2) UI-функції showError / showSuccess / clearError, які змінюють вигляд поля;
   3) обробники подій input, blur, change, submit і модальне вікно. */

"use strict";

/* ========================================================================
   1. Регулярні вирази та обмеження
   ======================================================================== */

// Ім'я: перший і останній символ — літера будь-якої абетки (\p{L}, потрібен прапорець u),
// усередині ще можна пробіл, апостроф (' ’ ʼ) і дефіс: «Анна-Марія», «Мар'яна», «O'Connor».
const NAME_REGEX = /^\p{L}[\p{L} '’ʼ-]*\p{L}$/u;

// Email: логін (латиниця, цифри, . _ % + -) @ домен (одна або кілька частин через крапку)
// і доменна зона щонайменше з 2 літер: name@example.com, ivan.petrenko@uni.lviv.ua.
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

// Телефон: рівно «+380» і ще 9 цифр, нічого до й після: +380671234567.
const PHONE_REGEX = /^\+380\d{9}$/;

// Символи, які люди часто ставлять у номері для зручності: пробіли, дужки, дефіси.
// Їх прибираємо (і пишемо про це в підказці під полем), усе інше перевіряємо як є.
const PHONE_CLEANUP_REGEX = /[\s()-]/g;

const NAME_MIN = 2;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1000;

// Кількість символів «як бачить людина»: емодзі рахується як 1, а не 2.
function countChars(text) {
	return Array.from(text).length;
}

/* ========================================================================
   2. Функції валідації: повертають текст помилки або порожній рядок
   ======================================================================== */

function validateName(value) {
	const name = value.trim();
	if (name === "") return "Введіть ім'я.";
	if (countChars(name) < NAME_MIN) return "Ім'я має містити щонайменше 2 символи.";
	if (!NAME_REGEX.test(name)) return "Ім'я може містити лише літери, пробіл, дефіс або апостроф.";
	return "";
}

function validateEmail(value) {
	const email = value.trim();
	if (email === "") return "Введіть email.";
	if (/\s/.test(email)) return "Email не може містити пробілів.";
	if (!email.includes("@")) return "Email має містити символ «@», наприклад name@example.com.";
	// Дві крапки поспіль або крапка на початку/перед @ — некоректний логін.
	if (/\.\./.test(email) || /^\./.test(email) || /\.@/.test(email)) {
		return "Перевірте крапки в email: їх не може бути дві поспіль, на початку чи перед «@».";
	}
	if (!EMAIL_REGEX.test(email)) return "Перевірте email: правильний формат — name@example.com.";
	return "";
}

// Прибирає з номера пробіли, дужки й дефіси: «+380 (67) 123-45-67» → «+380671234567».
function cleanPhone(value) {
	return value.trim().replace(PHONE_CLEANUP_REGEX, "");
}

function validatePhone(value) {
	const phone = cleanPhone(value);
	if (phone === "") return "Введіть номер телефону.";
	// Літери та інші сторонні символи.
	if (/[^\d+]/.test(phone)) return "Номер може містити лише цифри та «+» на початку.";
	// «+» десь посередині номера.
	if (phone.indexOf("+", 1) !== -1) return "Знак «+» може стояти лише на початку номера.";
	// Типова помилка: номер без коду країни — 0671234567.
	if (/^0\d{9}$/.test(phone)) return `Додайте код країни +38: +38${phone}.`;
	// Код країни без плюса — 380671234567.
	if (/^380\d{9}$/.test(phone)) return `Додайте «+» на початку: +${phone}.`;
	if (!phone.startsWith("+380")) return "Номер має починатися з +380.";
	if (!PHONE_REGEX.test(phone)) {
		const digitsAfterCode = phone.slice(4).length;
		return `Після +380 має бути 9 цифр — зараз ${digitsAfterCode}.`;
	}
	return "";
}

function validateMessage(value) {
	const message = value.trim();
	const length = countChars(message);
	if (length === 0) return "Напишіть повідомлення.";
	if (length < MESSAGE_MIN) return `Повідомлення має містити щонайменше ${MESSAGE_MIN} символів — зараз ${length}.`;
	if (length > MESSAGE_MAX) return `Повідомлення задовге: максимум ${MESSAGE_MAX} символів.`;
	return "";
}

function validateAgreement(isChecked) {
	return isChecked ? "" : "Підтвердіть згоду на обробку персональних даних.";
}

/* ========================================================================
   3. UI-функції: стани normal / error / success
   ======================================================================== */

// Класи рамки для кожного стану. Перед додаванням нового стану старі прибираємо,
// бо всі три класи мають однакову специфічність і «перемагав» би випадковий.
const BORDER_CLASSES = {
	normal: "border-line",
	error: "border-red-500",
	success: "border-green-500",
};

// У чекбокса власну рамку не видно, тож стан показуємо на всьому блоці-label навколо нього.
function getStateTarget(input) {
	return input.type === "checkbox" ? input.closest("[data-checkbox-box]") : input;
}

// Елемент для тексту помилки має id «<id поля>-error» (його ж указано в aria-describedby).
function getErrorElement(input) {
	return document.getElementById(`${input.id}-error`);
}

function setBorderState(input, state) {
	const target = getStateTarget(input);
	target.classList.remove(...Object.values(BORDER_CLASSES));
	target.classList.add(BORDER_CLASSES[state]);
}

// Помилка: червона рамка, aria-invalid="true" і текст під полем.
// textContent (а не innerHTML) — тож навіть введений HTML-код показується як звичайний текст.
function showError(input, message) {
	setBorderState(input, "error");
	input.setAttribute("aria-invalid", "true");
	getErrorElement(input).textContent = message;
}

// Успіх: зелена рамка, aria-invalid="false", текст помилки прибрано.
function showSuccess(input) {
	setBorderState(input, "success");
	input.setAttribute("aria-invalid", "false");
	getErrorElement(input).textContent = "";
}

// Початковий стан: звичайна рамка, без повідомлень.
function clearError(input) {
	setBorderState(input, "normal");
	input.setAttribute("aria-invalid", "false");
	getErrorElement(input).textContent = "";
}

/* ========================================================================
   4. Зв'язок полів із правилами
   ======================================================================== */

const form = document.getElementById("feedback-form");
const submitButton = document.getElementById("submit-btn");
const formStatus = document.getElementById("form-status");
const messageCounter = document.getElementById("message-counter");

const inputs = {
	name: document.getElementById("name"),
	email: document.getElementById("email"),
	phone: document.getElementById("phone"),
	message: document.getElementById("message"),
	agreement: document.getElementById("agreement"),
};

// Яка функція перевіряє яке поле.
const rules = {
	name: () => validateName(inputs.name.value),
	email: () => validateEmail(inputs.email.value),
	phone: () => validatePhone(inputs.phone.value),
	message: () => validateMessage(inputs.message.value),
	agreement: () => validateAgreement(inputs.agreement.checked),
};

// Назви полів для загального повідомлення під кнопкою.
const fieldLabels = {
	name: "Ім'я",
	email: "Email",
	phone: "Телефон",
	message: "Повідомлення",
	agreement: "Згода",
};

const fieldKeys = Object.keys(rules);

// dirty — у поле вже щось вводили; touched — поле вже перевіряли (після blur або submit).
// Поки поле не touched, помилок не показуємо: людина ще не закінчила вводити.
const dirtyFields = new Set();
const touchedFields = new Set();
let submitAttempted = false;
let isSubmitting = false;

// Перевіряє одне поле і показує результат. Повертає true, якщо поле валідне.
function checkField(key) {
	const error = rules[key]();
	if (error) {
		showError(inputs[key], error);
	} else {
		showSuccess(inputs[key]);
	}
	updateFormStatus();
	return error === "";
}

// Після невдалої спроби надіслати під кнопкою висить перелік помилок.
// Коли всі поля виправлено, прибираємо його, щоб не вводити в оману.
function updateFormStatus() {
	if (!submitAttempted || formStatus.textContent === "") return;
	const hasErrors = fieldKeys.some((key) => inputs[key].getAttribute("aria-invalid") === "true");
	if (!hasErrors) formStatus.textContent = "";
}

function updateMessageCounter() {
	messageCounter.textContent = `${countChars(inputs.message.value)} / ${MESSAGE_MAX}`;
}

// Автоформатування телефону (етап 10): лише прибираємо пробіли, дужки й дефіси.
// Цифри й букви не чіпаємо, тож помилку не приховуємо. Про це сказано в підказці під полем.
function normalizePhone() {
	const cleaned = cleanPhone(inputs.phone.value);
	if (cleaned !== inputs.phone.value) inputs.phone.value = cleaned;
}

/* ========================================================================
   5. Динамічна валідація: input і blur для текстових полів, change для чекбокса
   ======================================================================== */

["name", "email", "phone", "message"].forEach((key) => {
	const input = inputs[key];

	// Під час введення:
	// - поле вже перевіряли → оновлюємо помилку чи успіх «наживо»;
	// - ще ні → помилку не показуємо, але щойно значення стало правильним, підсвічуємо зеленим.
	input.addEventListener("input", () => {
		dirtyFields.add(key);
		if (key === "message") updateMessageCounter();

		if (touchedFields.has(key)) {
			checkField(key);
		} else if (rules[key]() === "") {
			showSuccess(input);
		} else {
			clearError(input);
		}
	});

	// Вихід із поля: якщо людина щось вводила — це вже взаємодія, перевіряємо.
	// Якщо просто пройшла Tab-ом повз порожнє поле — не лякаємо її помилкою.
	input.addEventListener("blur", () => {
		if (key === "phone") normalizePhone();
		if (dirtyFields.has(key) || touchedFields.has(key)) {
			touchedFields.add(key);
			checkField(key);
		}
	});
});

// Чекбокс: зміна стану — це вже взаємодія, перевіряємо одразу.
inputs.agreement.addEventListener("change", () => {
	touchedFields.add("agreement");
	checkField("agreement");
});

/* ========================================================================
   6. Надсилання форми
   ======================================================================== */

form.addEventListener("submit", (event) => {
	// Сервера немає, тож сторінку не перезавантажуємо — усе робимо тут.
	event.preventDefault();

	// Захист від швидкого повторного натискання «Надіслати».
	if (isSubmitting) return;

	submitAttempted = true;
	normalizePhone();

	// Перевіряємо всі поля (а не зупиняємося на першій помилці), щоб показати всі одразу.
	const invalidKeys = fieldKeys.filter((key) => {
		touchedFields.add(key);
		return !checkField(key);
	});

	if (invalidKeys.length > 0) {
		// Хоча б одне поле невалідне — форму не надсилаємо.
		const names = invalidKeys.map((key) => fieldLabels[key]).join(", ");
		formStatus.textContent = `Форму не надіслано. Виправте поля: ${names}.`;
		inputs[invalidKeys[0]].focus(); // фокус на перше поле з помилкою
		return;
	}

	formStatus.textContent = "";
	simulateSending();
});

// Імітація надсилання: справжнього бекенду немає, тому лише чекаємо 0,8 с,
// очищаємо форму й показуємо модальне вікно.
function simulateSending() {
	isSubmitting = true;
	submitButton.disabled = true;
	submitButton.textContent = "Надсилаємо…";

	const firstName = inputs.name.value.trim();

	setTimeout(() => {
		resetForm();
		isSubmitting = false;
		submitButton.disabled = false;
		submitButton.textContent = "Надіслати";
		openModal(firstName);
	}, 800);
}

// Очищення після успіху: значення, стани полів, лічильник і прапорці.
function resetForm() {
	form.reset();
	fieldKeys.forEach((key) => clearError(inputs[key]));
	dirtyFields.clear();
	touchedFields.clear();
	submitAttempted = false;
	formStatus.textContent = "";
	updateMessageCounter();
}

/* ========================================================================
   7. Модальне вікно успіху
   Закривається: кнопкою, клавішею Escape, кліком на фон. Клік усередині картки — ні.
   ======================================================================== */

const modal = document.getElementById("success-modal");
const modalCard = document.getElementById("modal-card");
const modalName = document.getElementById("modal-name");

function openModal(name) {
	modalName.textContent = name; // textContent — безпечно для будь-якого введеного тексту
	modal.showModal(); // нативний <dialog>: фон стає неактивним, фокус переходить у вікно
}

function closeModal() {
	if (modal.open) modal.close();
}

// Після закриття (будь-яким способом) повертаємо фокус на кнопку «Надіслати»,
// щоб користувач клавіатури не загубився на сторінці.
modal.addEventListener("close", () => {
	submitButton.focus();
});

// Кнопки «Зрозуміло» і «×».
modal.querySelectorAll("[data-modal-close]").forEach((button) => {
	button.addEventListener("click", closeModal);
});

// Escape. preventDefault — щоб закриття завжди йшло через closeModal().
modal.addEventListener("keydown", (event) => {
	if (event.key === "Escape") {
		event.preventDefault();
		closeModal();
	}
});

// Запасний шлях: браузер може сам надіслати подію cancel (наприклад, жестом «назад» на Android).
modal.addEventListener("cancel", (event) => {
	event.preventDefault();
	closeModal();
});

// Клік на фон. Фон (::backdrop) належить самому <dialog>, тож клік поза карткою має target = dialog.
// Перевіряємо і натискання, і відпускання: якщо людина виділяла текст у картці
// й відпустила мишу на фоні, вікно не закриється.
let pressStartedOutside = false;

modal.addEventListener("pointerdown", (event) => {
	pressStartedOutside = !modalCard.contains(event.target);
});

modal.addEventListener("click", (event) => {
	const clickedOutside = !modalCard.contains(event.target);
	if (pressStartedOutside && clickedOutside) closeModal();
	pressStartedOutside = false;
});

// Початковий стан лічильника (на випадок, якщо браузер відновив текст після оновлення сторінки).
updateMessageCounter();
