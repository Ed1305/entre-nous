export type CategoryId =
  | "se-decouvrir"
  | "intimite-emotionnelle"
  | "amour-affection"
  | "confiance-communication"
  | "notre-avenir"
  | "complicite-decouverte";

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  theme: string;
  icon: string; // lucide-react icon name
  sortOrder: number;
}

export interface FollowUpPrompt {
  id: string;
  prompt: string;
}

export type Difficulty = 1 | 2 | 3;

export interface Question {
  id: string;
  categoryId: CategoryId;
  question: string;
  followUpId: string;
  followUp: string;
  difficulty: Difficulty;
  tags: string[];
  sortOrder: number;
}

export type ChallengeCategory =
  | "gratitude"
  | "souvenirs"
  | "romance"
  | "avenir"
  | "communication"
  | "creativite"
  | "foi"
  | "temps-ensemble";

export interface Challenge {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  category: ChallengeCategory;
  sortOrder: number;
}

export interface FutureModule {
  id: string;
  title: string;
  description: string;
  questionIds: string[];
}
