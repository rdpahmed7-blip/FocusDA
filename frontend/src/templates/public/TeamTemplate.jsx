import { Reveal } from "../../components/ui/Reveal.jsx";
import { ContentBand } from "../sections/Band.jsx";
import { CtaBand } from "../sections/CtaBand.jsx";
import { FeatureCard } from "../sections/FeatureCard.jsx";
import { Hero } from "../sections/Hero.jsx";

function TeamMember({ name, initials, role, text, photo }) {
  return (
    <FeatureCard>
      <span className="avatar">
        {photo ? <img src={photo} alt={name} loading="lazy" /> : initials}
      </span>
      <h2>{name}</h2>
      <p className="team-role">{role}</p>
      <p>{text}</p>
    </FeatureCard>
  );
}

export function TeamTemplate({ content }) {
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
      <CtaBand {...call} />
    </>
  );
}
