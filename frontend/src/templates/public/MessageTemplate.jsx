import { ButtonLink } from "../../components/ui/Button.jsx";

/** One centred message with one action, for system pages. */
export function MessageTemplate({ content, visual }) {
  const { title, text, button } = content;
  return (
    <div className="message-page">
      {visual}
      <h1>{title}</h1>
      <p>{text}</p>
      <ButtonLink to={button.to}>{button.label}</ButtonLink>
    </div>
  );
}
