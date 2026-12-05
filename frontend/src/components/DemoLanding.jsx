import { useEffect, useRef } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PageLink } from "../app/DashboardRouter";
import { demoPath, guidePath } from "../lib/dashboardRoutes";
import "./demoLanding.css";

const features = [
  {
    title: "Аналитика пробежек",
    image: "analytics",
    description: "Сравнивай километраж, темп, пульс и мощность по неделям и месяцам. Открывай нужный день прямо из календаря.",
    example: "«Стал ли я бежать быстрее при том же пульсе?»",
  },
  {
    title: "План и восстановление",
    image: "plan",
    description: "Видишь, что было по плану и что записал Garmin. Сверяй нагрузку со сном и самочувствием, прежде чем менять расписание.",
    example: "«Что запланировано дальше и как я переношу нагрузку?»",
  },
  {
    title: "Консультант по запросу",
    image: "coach",
    description: "Проси разобрать тренировку, подвести итог или предложить правку с учётом цели и этапа. Ты решаешь, что сохранить.",
    example: "«Приближаюсь ли я к ближайшей вехе?»",
  },
];

function DemoLink() {
  return <PageLink to={demoPath} className="demo-landing-primary">
    Открыть интерактивное демо <ArrowRight size={18} aria-hidden="true" />
  </PageLink>;
}

export default function DemoLanding() {
  const landingRef = useRef(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.IntersectionObserver) return;
    const cards = [...landingRef.current.querySelectorAll(".demo-landing-feature, .demo-landing-mission")];
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("demo-landing-reveal");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.2 });
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="demo-landing" ref={landingRef}>
      <section className="demo-landing-hero" aria-labelledby="demo-landing-title">
        <img className="demo-landing-hero-image" src="/demo-media/hero.webp" width="1672" height="941"
          alt="" fetchPriority="high" />
        <div className="demo-landing-wrap demo-landing-hero-content">
          <p className="demo-landing-brand">Твой тренер</p>
          <p className="demo-landing-mission">Контролируй каждый шаг на пути к цели. 🏃‍♂️</p>
          <h1 id="demo-landing-title">Бег, нагрузка<br />и путь к цели</h1>
          <p className="demo-landing-lede">Смотри статистику пробежек, сопоставляй план с фактом и разбирай тренировки с консультантом, когда нужен второй взгляд.</p>
          <DemoLink />
          <p className="demo-landing-note">Вымышленные данные · без регистрации и ключей</p>
        </div>
      </section>

      <section className="demo-landing-wrap demo-landing-features" aria-labelledby="demo-features-title">
        <h2 id="demo-features-title">Что внутри</h2>
        <div className="demo-landing-grid">
          {features.map(({ title, image, description, example }) => (
            <article key={image} className="demo-landing-feature">
              <img src={`/demo-media/${image}.webp`} alt="" width="1120" height="630" loading="lazy" decoding="async" />
              <div className="demo-landing-feature-copy">
                <h3>{title}</h3>
                <p>{description}</p>
                <p className="demo-landing-example">{example}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="demo-landing-wrap demo-landing-end" aria-label="Попробовать Garmin Trainer">
        <div>
          <h2>Открой демо и выбери тренировку</h2>
          <p>Полистай календарь, открой месячные графики и посмотри детали пробежек.</p>
        </div>
        <div className="demo-landing-actions">
          <DemoLink />
          <PageLink to={guidePath} className="demo-landing-secondary">
            Как подключить Garmin <ArrowUpRight size={15} aria-hidden="true" />
          </PageLink>
        </div>
      </section>
    </main>
  );
}
