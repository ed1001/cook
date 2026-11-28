import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scaleText } from './scale.mjs';

const cases = (factor, pairs) => {
  for (const [input, expected] of pairs) assert.equal(scaleText(input, factor), expected, `${input} ×${factor}`);
};

test('×1 returns the text untouched', () => {
  cases(1, [['1.5 tbsp, 2–3 cloves, 2 × 400 g', '1.5 tbsp, 2–3 cloves, 2 × 400 g']]);
});

test('beef chili at ×2', () => {
  cases(2, [
    ['1 kg lean beef mince (5% fat)', '2 kg lean beef mince (5% fat)'],
    [
      '2 × 400 g black beans (drained), 1 × 400 g kidney beans (drained) — fiber + slow carb',
      '4 × 400 g black beans (drained), 2 × 400 g kidney beans (drained) — fiber + slow carb',
    ],
    ['2 bell peppers, 2 onions, 4 garlic cloves', '4 bell peppers, 4 onions, 8 garlic cloves'],
    ['Ingredients (6 portions)', 'Ingredients (12 portions)'],
    ['Spices: 1 tbsp each cumin + smoked paprika; 1 tsp oregano; chili to taste', 'Spices: 2 tbsp each cumin + smoked paprika; 2 tsp oregano; chili to taste'],
  ]);
});

test('integers and counts round to the nearest ½', () => {
  cases(0.5, [['3 onions', '1½ onions'], ['Garlic — 5 heads', 'Garlic — 2½ heads'], ['1 tbsp oil', '½ tbsp oil']]);
  cases(1.5, [['1 tbsp oil', '1½ tbsp oil'], ['3 limes', '4½ limes'], ['5 bay leaves', '7½ bay leaves']]);
  cases(3, [['2 onions', '6 onions']]);
});

test('tiny counts go to quarters, never zero', () => {
  cases(0.5, [['½ tsp salt', '¼ tsp salt'], ['¼ tsp salt', '¼ tsp salt']]);
});

test('decimals', () => {
  cases(2, [['Soy sauce — 4.5 tbsp', 'Soy sauce — 9 tbsp']]);
  cases(1.5, [['Pork shoulder — 1.8 kg, cubed ~4 cm', 'Pork shoulder — 2.7 kg, cubed ~4 cm']]);
  cases(0.5, [['1.5 tbsp thyme', '1 tbsp thyme']]);
});

test('pack counts scale, pack sizes do not', () => {
  cases(2, [['Chopped tomatoes — 8 × 400 g tins', 'Chopped tomatoes — 16 × 400 g tins'], ['2 x 400 ml coconut milk', '4 x 400 ml coconut milk'], ['1 × 330–500 ml dark beer', '2 × 330–500 ml dark beer']]);
  cases(0.5, [['Butter beans — 3 × 400 g tins', 'Butter beans — 1½ × 400 g tins']]);
});

test('unicode and ascii fractions', () => {
  cases(2, [['need ¾', 'need 1½'], ['1½ lemons', '3 lemons'], ['1/2 tsp chili', '1 tsp chili']]);
  cases(3, [['½ tsp salt', '1½ tsp salt']]);
});

test('ranges scale both ends', () => {
  cases(2, [['2–3 garlic cloves', '4–6 garlic cloves'], ['1-2 chillies', '2-4 chillies'], ['200–300 g spinach', '400–600 g spinach']]);
  cases(0.5, [['2–3 garlic cloves', '1–1½ garlic cloves']]);
});

test('metric amounts round sensibly and change unit across 1000', () => {
  cases(2, [['600 g frozen spinach', '1.2 kg frozen spinach'], ['Stock cubes — for 800 ml', 'Stock cubes — for 1.6 L'], ['1 L water', '2 L water']]);
  cases(0.5, [['1 kg lean beef mince', '500 g lean beef mince'], ['~260 ml olive oil', '~130 ml olive oil'], ['1.35 L water', '680 ml water']]);
  cases(1.5, [['400 g', '600 g'], ['75 ml', '115 ml'], ['100 g', '150 g'], ['Ginger — 75 g', 'Ginger — 115 g'], ['1.3 kg', '1.95 kg']]);
  cases(3, [['7 g yeast', '21 g yeast'], ['400g', '1.2kg']]);
});

test('text without quantities is left alone', () => {
  cases(2, [['chili to taste', 'chili to taste'], ['Nutmeg *(if out)*', 'Nutmeg *(if out)*'], ['', '']]);
});

test('times, lengths, percentages, temperatures, dates and multipliers are left alone', () => {
  cases(2, [
    ['simmer 25–30 min', 'simmer 25–30 min'],
    ['2 hr', '2 hr'],
    ['cubed ~4 cm', 'cubed ~4 cm'],
    ['5% fat', '5% fat'],
    ['oven 200 °C', 'oven 200 °C'],
    ['at 0:20', 'at 0:20'],
    ['COOK 2026-11-27', 'COOK 2026-11-27'],
    ['(2× → ~14 portions)', '(2× → ~28 portions)'],
    ['vitamin B12', 'vitamin B12'],
    ['1 madame jeanette (AH, 100 g pack)', '2 madame jeanette (AH, 100 g pack)'],
  ]);
});
