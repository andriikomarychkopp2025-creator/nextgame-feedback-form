/* Дизайн-токени NextGame для Tailwind CSS (Play CDN) — ті самі, що в ЛР6–8.
   Імена кольорів стають класами: bg-surface, text-muted, border-line, bg-primary тощо.
   Кольори станів форми беремо зі стандартної палітри Tailwind:
   border-red-500 (помилка) і border-green-500 (успіх), як вимагає ЛР9. */
const nextGameConfig = {
	theme: {
		extend: {
			colors: {
				page: "#14121A",        // фон сторінки
				chrome: "#0E0C12",      // шапка і підвал
				surface: "#1B1D36",     // картки й панелі
				raised: {
					DEFAULT: "#242747", // поля форми
					hover: "#2B2F55",   // поле під курсором (ЛР9)
				},
				line: {
					DEFAULT: "#6F7296", // рамки
					soft: "#4A4C6A",    // світлі рамки карток
				},
				ink: "#F4F4F6",         // основний текст
				muted: "#9395B2",       // другорядний текст
				primary: {
					DEFAULT: "#6846E5", // головні кнопки
					dark: "#5835D4",    // стан hover/active
				},
				brand: {
					DEFAULT: "#7C5CFF", // логотип
					soft: "#9680FF",    // акцентний текст і посилання
				},
				accent: {
					DEFAULT: "#00CDB8", // бірюзовий акцент
					bright: "#00E5C3",  // рамка фокусу
				},
			},
			fontFamily: {
				sans: ["Inter", "system-ui", "sans-serif"],
			},
		},
	},
};

// У браузері налаштування читає Play CDN (глобальний об'єкт tailwind),
// а розширення Tailwind CSS IntelliSense у VS Code — через module.exports.
if (typeof tailwind !== "undefined") tailwind.config = nextGameConfig;
if (typeof module !== "undefined") module.exports = nextGameConfig;
