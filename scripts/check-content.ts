import { categories, challenges, followUpPrompts, futureModules, questionById, questions } from "../src/content";

const errors: string[] = [];
const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function unique(label: string, values: string[]) {
  const seen = new Map<string, number>();
  values.forEach((v) => seen.set(norm(v), (seen.get(norm(v)) ?? 0) + 1));
  for (const [v, n] of seen) if (n > 1) errors.push(`${label} en double : "${v}" (${n}x)`);
}

if (categories.length !== 6) errors.push(`Il faut 6 catégories, trouvé ${categories.length}`);
if (questions.length !== 120) errors.push(`Il faut 120 questions, trouvé ${questions.length}`);
for (const c of categories) {
  const n = questions.filter((q) => q.categoryId === c.id).length;
  if (n !== 20) errors.push(`${c.name} : 20 questions attendues, trouvé ${n}`);
}
if (challenges.length !== 30) errors.push(`Il faut 30 défis, trouvé ${challenges.length}`);
if (followUpPrompts.length < 40) errors.push(`Il faut au moins 40 relances, trouvé ${followUpPrompts.length}`);

unique("Question", questions.map((q) => q.question));
unique("ID de question", questions.map((q) => q.id));
unique("Titre de défi", challenges.map((c) => c.title));
unique("Description de défi", challenges.map((c) => c.description));
unique("Relance", followUpPrompts.map((f) => f.prompt));

for (const q of questions) {
  if (!q.followUp) errors.push(`${q.id} : relance manquante (${q.followUpId})`);
  if (!q.question.trim().endsWith("?")) errors.push(`${q.id} : ne se termine pas par « ? »`);
}
for (const m of futureModules)
  for (const id of m.questionIds) if (!questionById[id]) errors.push(`Module ${m.id} : question inconnue ${id}`);

if (errors.length) {
  console.error("Contenu invalide :\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(
  `Contenu OK : ${questions.length} questions (6 x 20), ${challenges.length} défis, ${followUpPrompts.length} relances, ${futureModules.length} modules, aucun doublon.`,
);
