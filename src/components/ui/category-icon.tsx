import { Compass, Heart, HeartHandshake, Home, MessagesSquare, Sparkles, type LucideProps } from "lucide-react";

const icons = { Compass, Heart, HeartHandshake, Home, MessagesSquare, Sparkles };

export function CategoryIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = icons[name as keyof typeof icons] ?? Sparkles;
  return <Icon aria-hidden {...props} />;
}
