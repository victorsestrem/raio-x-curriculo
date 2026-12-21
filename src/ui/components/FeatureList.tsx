const FEATURES = [
  {
    title: 'Nota de 0 a 100, antes e depois',
    text: 'Quanto do que a vaga pede aparece no seu currículo, e quanto sobe com as frases novas que você aceitar.',
  },
  { title: 'Robô de RH', text: 'O que o sistema de triagem lê errado no seu arquivo.' },
  {
    title: 'Reescrita honesta',
    text: 'IA grátis, com a sua conta. Ela não inventa: o que falta vira pergunta.',
  },
] as const;

export function FeatureList() {
  return (
    <section id="como-funciona" aria-labelledby="features-title">
      <h2 id="features-title" className="visually-hidden">
        O que você recebe
      </h2>
      <ul className="grid gap-5 border-t border-line pt-8 pb-[clamp(56px,7vw,96px)] tab:grid-cols-3 tab:gap-8">
        {FEATURES.map((feature) => (
          <li key={feature.title}>
            <h3 className="text-base font-semibold tracking-[-0.01em]">{feature.title}</h3>
            <p className="mt-1.5 text-[15px] text-soft">{feature.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
