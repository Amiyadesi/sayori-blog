/// <reference types="mdast" />
import { h } from "hastscript";

const SITE_LANG = String(process.env.SITE_LANG || "zh_CN")
	.toLowerCase()
	.replaceAll("_", "-");
const IS_ENGLISH_BUILD = SITE_LANG.startsWith("en");
const IS_TRADITIONAL_BUILD = SITE_LANG === "zh-hant" || SITE_LANG === "zh-tw";

const RATE_PER_KG = 1.6;

const labels = {
	ja: {
		title: "1日に必要なたんぱく質の目安",
		subtitle: "体重 1 kg あたり 1.6 g として、身近な食品の量に換算します。",
		weightLabel: "体重（kg）",
		totalSuffix: "g ／日",
		note: "あくまで目安で、個別の栄養指導ではありません。必要量は運動量、エネルギー摂取量、体調によって変わります。",
		egg: "卵（1 個約 50 g）",
		unit: "個",
		chicken: "鶏むね肉",
		milk: "牛乳",
		tofu: "木綿豆腐"
	},
	ko: {
		title: "하루 단백질 섭취량 계산",
		subtitle: "체중 1kg당 1.6g을 기준으로 흔히 먹는 식품의 양으로 환산해요.",
		weightLabel: "체중(kg)",
		totalSuffix: "g (하루 단백질)",
		note: "개인별 영양 처방이 아닌 참고용 추정치예요. 실제 필요량은 운동량, 에너지 섭취량, 몸 상태에 따라 달라져요.",
		egg: "달걀(개당 약 50g)",
		unit: "개",
		chicken: "닭가슴살",
		milk: "우유",
		tofu: "단단한 두부"
	},
	fr: {
		title: "Estimation des protéines par jour",
		subtitle: "Équivalences alimentaires pour 1,6 g par kilo de poids corporel.",
		weightLabel: "Votre poids (kg)",
		totalSuffix: "g de protéines par jour",
		note: "Estimation indicative, sans prescription individuelle. Les besoins varient selon l’entraînement, les apports énergétiques et la condition physique.",
		egg: "Œufs (environ 50 g chacun)",
		unit: "œufs",
		chicken: "Blanc de poulet",
		milk: "Lait",
		tofu: "Tofu ferme"
	},
	es: {
		title: "Estimación diaria de proteínas",
		subtitle: "Equivalencias en alimentos comunes a razón de 1,6 g por kilo de peso.",
		weightLabel: "Tu peso (kg)",
		totalSuffix: "g de proteína al día",
		note: "Es una estimación orientativa, no una pauta individual. Las necesidades varían con el entrenamiento, el aporte energético y la condición física.",
		egg: "Huevos (unos 50 g cada uno)",
		unit: "huevos",
		chicken: "Pechuga de pollo",
		milk: "Leche",
		tofu: "Tofu firme"
	},
	de: {
		title: "Täglicher Proteinbedarf",
		subtitle: "Umgerechnet in Lebensmittel, mit 1,6 g pro Kilogramm Körpergewicht.",
		weightLabel: "Körpergewicht (kg)",
		totalSuffix: "g Protein pro Tag",
		note: "Ein Richtwert, keine persönliche Ernährungsempfehlung. Der Bedarf hängt von Training, Energiezufuhr und körperlicher Verfassung ab.",
		egg: "Eier (je ca. 50 g)",
		unit: "Eier",
		chicken: "Hähnchenbrust",
		milk: "Milch",
		tofu: "Fester Tofu"
	},
	"pt-br": {
		title: "Estimativa diária de proteínas",
		subtitle: "Equivalências em alimentos comuns com base em 1,6 g por quilo de peso corporal.",
		weightLabel: "Seu peso (kg)",
		totalSuffix: "g de proteína por dia",
		note: "Estimativa de referência, não uma prescrição individual. As necessidades variam conforme o treino, a ingestão de energia e a condição física.",
		egg: "Ovos (cerca de 50 g cada)",
		unit: "ovos",
		chicken: "Peito de frango",
		milk: "Leite",
		tofu: "Tofu firme"
	}
}[SITE_LANG];

const COPY = labels ? {
	...labels,
	placeholder: "60",
	foods: [
		{ label: labels.egg, proteinPerUnit: 6.5, perAmount: 1, unit: labels.unit },
		{ label: labels.chicken, proteinPerUnit: 23, perAmount: 100, unit: "g" },
		{ label: labels.milk, proteinPerUnit: 3.3, perAmount: 100, unit: "ml" },
		{ label: labels.tofu, proteinPerUnit: 8, perAmount: 100, unit: "g" },
	],
} : IS_ENGLISH_BUILD
	? {
			title: "Daily protein estimate",
			subtitle: "Estimated at 1.6 g per kg of body weight, converted into common foods",
			weightLabel: "Your body weight (kg)",
			placeholder: "60",
			totalSuffix: "g of protein per day",
			note: "This is a rough estimate for reference only, not an individual nutrition prescription. Actual needs depend on training, energy intake and body condition.",
			foods: [
				{ label: "Eggs (about 50 g each)", proteinPerUnit: 6.5, perAmount: 1, unit: "eggs" },
				{ label: "Chicken breast", proteinPerUnit: 23, perAmount: 100, unit: "g" },
				{ label: "Milk", proteinPerUnit: 3.3, perAmount: 100, unit: "ml" },
				{ label: "Firm tofu", proteinPerUnit: 8, perAmount: 100, unit: "g" },
			],
		}
	: IS_TRADITIONAL_BUILD
		? {
				title: "每日蛋白質估算",
				subtitle: "按每公斤體重 1.6 g 估算，換算成常見食物的份量",
				weightLabel: "你的體重（kg）",
				placeholder: "60",
				totalSuffix: "g 蛋白質 / 天",
				note: "數值僅為估算，不是個人化的營養處方。實際需求與訓練狀況、能量攝入和身體條件有關。",
				foods: [
					{ label: "雞蛋（約 50 g / 個）", proteinPerUnit: 6.5, perAmount: 1, unit: "個" },
					{ label: "雞胸肉", proteinPerUnit: 23, perAmount: 100, unit: "g" },
					{ label: "牛奶", proteinPerUnit: 3.3, perAmount: 100, unit: "ml" },
					{ label: "北豆腐", proteinPerUnit: 8, perAmount: 100, unit: "g" },
				],
			}
		: {
				title: "每日蛋白质估算",
				subtitle: "按每公斤体重 1.6 g 估算，换算成常见食物的份量",
				weightLabel: "你的体重（kg）",
				placeholder: "60",
				totalSuffix: "g 蛋白质 / 天",
				note: "数值仅为估算，不是个性化的营养处方。实际需求与训练状况、能量摄入和身体条件有关。",
				foods: [
					{ label: "鸡蛋（约 50 g / 个）", proteinPerUnit: 6.5, perAmount: 1, unit: "个" },
					{ label: "鸡胸肉", proteinPerUnit: 23, perAmount: 100, unit: "g" },
					{ label: "牛奶", proteinPerUnit: 3.3, perAmount: 100, unit: "ml" },
					{ label: "北豆腐", proteinPerUnit: 8, perAmount: 100, unit: "g" },
				],
			};

/**
 * @param {Record<string, string>} properties
 * @param {import('mdast').RootContent[]} children
 */
export function ProteinCalculatorComponent(properties, children) {
	if (Array.isArray(children) && children.length !== 0) {
		return h(
			"div",
			{ class: "hidden" },
			'Invalid directive. ("protein-calculator" must be a leaf directive)',
		);
	}

	// Food ratios are handed to the client script so the maths lives in one place.
	const foods = COPY.foods.map((food) => ({
		label: food.label,
		per: food.proteinPerUnit,
		amount: food.perAmount,
		unit: food.unit,
	}));

	return h(
		"section",
		{
			class: "protein-calc no-styling",
			"data-protein-calculator": "",
			"data-protein-rate": String(RATE_PER_KG),
			"data-protein-foods": JSON.stringify(foods),
		},
		[
			h("div", { class: "protein-calc-head" }, [
				h("div", { class: "protein-calc-title" }, COPY.title),
				h("div", { class: "protein-calc-sub" }, COPY.subtitle),
			]),
			h("label", { class: "protein-calc-field" }, [
				h("span", { class: "protein-calc-field-label" }, COPY.weightLabel),
				h("input", {
					class: "protein-calc-input",
					type: "number",
					inputmode: "decimal",
					min: "20",
					max: "250",
					step: "0.1",
					placeholder: COPY.placeholder,
					autocomplete: "off",
					"data-protein-weight": "",
				}),
			]),
			h(
				"div",
				{ class: "protein-calc-output", "data-protein-output": "", hidden: true },
				[
					h("p", { class: "protein-calc-total" }, [
						h("span", { class: "protein-calc-total-value", "data-protein-total": "" }, "—"),
						h("span", { class: "protein-calc-total-unit" }, COPY.totalSuffix),
					]),
					h("ul", { class: "protein-calc-foods", "data-protein-foods-list": "" }),
				],
			),
			h("p", { class: "protein-calc-note" }, COPY.note),
		],
	);
}
