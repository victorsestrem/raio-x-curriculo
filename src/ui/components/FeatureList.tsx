const FEATURES = [
  {
    title: 'Nota de 0 a 100, antes e depois',
    text: 'Quanto do que a vaga pede aparece no seu currículo, e quanto pode aparecer.',
  },
  { title: 'Robô de RH', text: 'O que o sistema de triagem lê errado no seu arquivo.' },
  { title: 'Reescrita honesta', text: 'A IA não inventa. O que falta vira pergunta.' },
] as const;

export function FeatureList() {
  return (
    <section id="como-funciona" aria-labelledby="features-title" className="pb-16">
      <h2 id="features-title" className="visually-hidden">
        O que você recebe
      </h2>
      <ul className="grid gap-4 md:grid-cols-[1.4fr_1fr_1fr]">
        {FEATURES.map((feature) => (
          <li
            key={feature.title}
            className="group rounded-card bg-paper p-[22px] first:bg-ink first:text-white"
          >
            <h3 className="text-[17px] font-bold tracking-[-0.01em]">{feature.title}</h3>
            <p className="mt-1.5 text-sm text-soft group-first:text-on-ink-muted">{feature.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
