import type { Category } from "./types";

export const categories: Category[] = [
  {
    id: "se-decouvrir",
    name: "Se découvrir",
    shortName: "Découvrir",
    description: "Personnalité, enfance, rêves, souvenirs et valeurs.",
    theme: "Ce qui fait de chacun de vous la personne qu'il est.",
    icon: "Compass",
    sortOrder: 1,
  },
  {
    id: "intimite-emotionnelle",
    name: "Intimité émotionnelle",
    shortName: "Intimité",
    description: "Vulnérabilité, émotions, sécurité et compréhension.",
    theme: "Oser dire ce que l'on ressent, et se sentir accueilli.",
    icon: "HeartHandshake",
    sortOrder: 2,
  },
  {
    id: "amour-affection",
    name: "Amour et affection",
    shortName: "Amour",
    description: "Langages de l'amour, tendresse, romance et attention.",
    theme: "Les gestes et les mots qui font se sentir aimé.",
    icon: "Heart",
    sortOrder: 3,
  },
  {
    id: "confiance-communication",
    name: "Confiance et communication",
    shortName: "Confiance",
    description: "Confiance, limites, respect, désaccords et pardon.",
    theme: "Se parler vrai, même quand c'est difficile.",
    icon: "MessagesSquare",
    sortOrder: 4,
  },
  {
    id: "notre-avenir",
    name: "Notre avenir",
    shortName: "Avenir",
    description: "Mariage, famille, foi, enfants, finances et ambitions.",
    theme: "Le foyer et la vie que vous voulez bâtir ensemble.",
    icon: "Home",
    sortOrder: 5,
  },
  {
    id: "complicite-decouverte",
    name: "Complicité et découverte",
    shortName: "Complicité",
    description: "Humour, imagination, souvenirs et aventures partagées.",
    theme: "Rire, rêver et inventer des souvenirs à deux.",
    icon: "Sparkles",
    sortOrder: 6,
  },
];

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<
  Category["id"],
  Category
>;
