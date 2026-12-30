import { FlipCard } from "../../components/ui/FlipCard.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { ContentBand } from "../sections/Band.jsx";
import { ContactForm } from "../sections/ContactForm.jsx";
import { Hero } from "../sections/Hero.jsx";

function TeamMember({ name, initials, role, text, photo }) {
  return (
    <FlipCard
      label={`What ${name} does`}
      front={
        <>
          <span className="avatar">
            {photo ? <img src={photo} alt={name} loading="lazy" /> : initials}
          </span>
          <h2>{name}</h2>
          <p className="team-role">{role}</p>
        </>
      }
      back={
        <>
          <p className="flip-back-title">{name}</p>
          <p>{text}</p>
        </>
      }
    />
  );
}

export function TeamTemplate({ content, contactHelp }) {
  const { hero, members, call } = content;
  return (
    <>
      <Hero {...hero} />
      <ContentBand>
        <Reveal as="ul" itemAs="li" className="team-grid">
          {members.map((member) => (
            <TeamMember key={member.name} {...member} />
          ))}
        </Reveal>
      </ContentBand>
      <section className="cta-band">
        <Reveal className="section-inner">
          <ContactForm {...call} help={contactHelp} />
        </Reveal>
      </section>
    </>
  );
}
