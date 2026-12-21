import type { Challenge, ChallengeCategory } from "./types";

type Row = [string, string, number, ChallengeCategory];

const raw: Row[] = [
  ["Le compliment inattendu", "Donnez chacun trois qualités que vous admirez chez l'autre.", 10, "gratitude"],
  ["Notre première impression", "Racontez votre première impression lors de votre rencontre.", 15, "souvenirs"],
  ["La lettre du cœur", "Écrivez une lettre expliquant pourquoi l'autre est important dans votre vie.", 30, "romance"],
  ["Le rendez-vous idéal", "Imaginez chacun une soirée parfaite avec un budget raisonnable.", 15, "romance"],
  ["Les cinq mercis", "Remerciez-vous mutuellement pour cinq choses concrètes.", 10, "gratitude"],
  ["Le souvenir oublié", "Racontez un souvenir que vous n'avez jamais vraiment pris le temps de partager.", 15, "souvenirs"],
  ["Notre vision commune", "Décrivez votre maison idéale.", 20, "avenir"],
  ["Le portrait chinois", "Décrivez votre relation comme une saison, une couleur et une chanson.", 10, "creativite"],
  ["La promesse réaliste", "Choisissez une petite habitude positive à construire ensemble.", 15, "avenir"],
  ["Le rêve secret", "Partagez un rêve personnel que vous aimeriez réaliser.", 15, "communication"],
  ["La playlist du couple", "Choisissez trois chansons qui racontent votre histoire.", 15, "creativite"],
  ["Le dîner imaginaire", "Composez votre menu idéal pour un dîner à deux.", 15, "creativite"],
  ["Le compliment détaillé", "Expliquez une qualité de l'autre que vous admirez avec un exemple précis.", 10, "gratitude"],
  ["La journée parfaite", "Organisez une journée sans téléphone ni distractions.", 30, "temps-ensemble"],
  ["Notre histoire en cinq dates", "Identifiez cinq moments importants de votre relation.", 20, "souvenirs"],
  ["La gratitude silencieuse", "Écrivez trois choses que vous appréciez mais que vous dites rarement.", 10, "gratitude"],
  ["Le défi de l'écoute", "Pendant trois minutes, l'un parle et l'autre écoute sans interrompre. Puis inversez.", 10, "communication"],
  ["Notre rituel", "Inventez une tradition hebdomadaire rien qu'à vous.", 15, "creativite"],
  ["Le projet commun", "Choisissez un objectif réalisable à atteindre ensemble.", 20, "avenir"],
  ["Le voyage de nos rêves", "Planifiez un voyage imaginaire avec étapes et activités.", 25, "creativite"],
  ["Le message surprise", "Écrivez un message d'encouragement à lire lors d'une journée difficile.", 10, "romance"],
  ["La capsule temporelle", "Écrivez une lettre à ouvrir dans cinq ans.", 30, "avenir"],
  ["La soirée sans écrans", "Passez un moment ensemble sans notifications.", 60, "temps-ensemble"],
  ["Le quiz de mémoire", "Posez-vous trois questions sur vos souvenirs communs.", 10, "souvenirs"],
  ["La danse improvisée", "Choisissez une chanson et partagez une danse si vous en avez envie.", 5, "romance"],
  ["La recette familiale", "Partagez une recette qui représente votre enfance ou votre famille.", 20, "souvenirs"],
  ["Le futur nous", "Décrivez une journée ordinaire de votre vie dans dix ans.", 15, "avenir"],
  ["La prière commune", "Si vous le souhaitez, partagez vos intentions et souhaits pour votre couple.", 15, "foi"],
  ["Le tableau de rêves", "Énumérez cinq objectifs que vous aimeriez accomplir ensemble.", 20, "avenir"],
  ["La célébration", "Choisissez une réussite de votre couple et prenez le temps de la célébrer.", 15, "gratitude"],
];

export const challenges: Challenge[] = raw.map(([title, description, durationMinutes, category], i) => ({
  id: `defi-${String(i + 1).padStart(2, "0")}`,
  title,
  description,
  durationMinutes,
  category,
  sortOrder: i + 1,
}));

export const challengeById: Record<string, Challenge> = Object.fromEntries(challenges.map((c) => [c.id, c]));

export const challengeCategoryLabels: Record<ChallengeCategory, string> = {
  gratitude: "Gratitude",
  souvenirs: "Souvenirs",
  romance: "Romance",
  avenir: "Avenir",
  communication: "Communication",
  creativite: "Créativité",
  foi: "Foi",
  "temps-ensemble": "Temps ensemble",
};
