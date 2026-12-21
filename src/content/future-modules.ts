import type { FutureModule } from "./types";

export const futureModules: FutureModule[] = [
  { id: "mariage", title: "Notre vision du mariage", description: "Ce que vous attendez du mariage et ce que vous voulez y protéger.", questionIds: ["notre-avenir-13", "notre-avenir-19", "amour-affection-10", "amour-affection-20"] },
  { id: "foyer", title: "Notre foyer", description: "L'ambiance, le lieu et le rythme de votre maison.", questionIds: ["notre-avenir-01", "notre-avenir-09"] },
  { id: "famille", title: "Notre famille", description: "Vos familles, vos racines et la famille que vous formez.", questionIds: ["notre-avenir-05", "notre-avenir-07", "notre-avenir-11"] },
  { id: "enfants", title: "Nos futurs enfants", description: "Les parents que vous voulez être et ce que vous voulez transmettre.", questionIds: ["notre-avenir-02", "notre-avenir-10"] },
  { id: "finances", title: "Notre gestion financière", description: "Budget, épargne et projets à financer ensemble.", questionIds: ["notre-avenir-04", "notre-avenir-15", "notre-avenir-17"] },
  { id: "foi", title: "Notre foi", description: "La place de la foi et de la prière dans votre vie commune.", questionIds: ["notre-avenir-03", "notre-avenir-12"] },
  { id: "carrieres", title: "Nos carrières", description: "Se soutenir dans le travail et les ambitions de chacun.", questionIds: ["notre-avenir-16", "se-decouvrir-11"] },
  { id: "ambitions", title: "Nos ambitions", description: "Les rêves et l'héritage que vous voulez construire.", questionIds: ["notre-avenir-06", "notre-avenir-18", "notre-avenir-20", "se-decouvrir-08"] },
  { id: "responsabilites", title: "Nos responsabilités", description: "Qui fait quoi, et comment décider ensemble.", questionIds: ["notre-avenir-09", "notre-avenir-14", "confiance-communication-19"] },
  { id: "traditions", title: "Nos traditions familiales", description: "Les traditions à garder et celles à inventer.", questionIds: ["notre-avenir-07", "amour-affection-17", "complicite-decouverte-17"] },
];
