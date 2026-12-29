import { Accordion } from "../sections/Accordion.jsx";
import { Hero } from "../sections/Hero.jsx";

export function FaqTemplate({ content }) {
  const { hero, categories, menu_label: menuLabel } = content;
  return (
    <>
      <Hero {...hero} />
      <div className="band band-plain">
        <div className="section-inner side-menu-layout">
          <nav className="side-menu" aria-label={menuLabel}>
            {categories.map((category) => (
              <a key={category.id} href={`#${category.id}`}>
                {category.title}
              </a>
            ))}
          </nav>
          <div className="stacked-sections">
            {categories.map((category) => (
              <section key={category.id} id={category.id}>
                <h2>{category.title}</h2>
                <Accordion items={category.items} />
              </section>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
