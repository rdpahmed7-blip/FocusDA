/** First letters of the first two words, or of the email when there is no name. */
function initials(text) {
  return text
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** Person with initials, name and email; accounts made for admins may have no name. */
export function Person({ name, email, onOpen }) {
  const title = name?.trim() || email || "No name";
  return (
    <span className="person">
      <span className="person-avatar" aria-hidden="true">
        {initials(title)}
      </span>
      <span className="person-text">
        {onOpen ? (
          <button type="button" className="link-button" onClick={onOpen}>
            {title}
          </button>
        ) : (
          <strong>{title}</strong>
        )}
        {email && email !== title ? <span className="helper-text">{email}</span> : null}
      </span>
    </span>
  );
}
