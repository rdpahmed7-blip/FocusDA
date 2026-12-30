import { useNavigate } from "react-router-dom";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";

const copy = site.suspended;

export function SuspendedPage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const navigate = useNavigate();
  const { session, signOut } = useAuth();

  const logOut = async () => {
    await signOut();
    navigate(site.login.path, { replace: true });
  };

  return (
    <FormCard title={copy.title} icon={<DrawnIcon name="alert" tone="gold" />}>
      <p>{copy.text}</p>
      <div className="stack-small">
        <ButtonLink to={copy.button.to} block>
          {copy.button.label}
        </ButtonLink>
        {session ? (
          <Button variant="secondary" block onClick={logOut}>
            Log out
          </Button>
        ) : null}
      </div>
    </FormCard>
  );
}
