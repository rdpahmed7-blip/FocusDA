import { Link, Navigate, useLocation } from "react-router-dom";
import { homePath } from "../../app/destinations.js";
import { ProductVisual } from "../../components/visuals/ProductVisuals.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { BrandPanel } from "../../templates/sections/BrandPanel.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";
import { LoginForm } from "./LoginForm.jsx";

const copy = site.login;

function FloatingCards() {
  return (
    <div className="floating-cards">
      <ProductVisual name="dashboard" />
      <ProductVisual name="quality" />
    </div>
  );
}

export function LoginPage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const { session, me } = useAuth();
  const location = useLocation();

  if (session && me) {
    const home = homePath(me);
    const target = home === "/workspace" ? (location.state?.from ?? home) : home;
    return <Navigate to={target} replace />;
  }

  return (
    <div className="signup-split login-split">
      <BrandPanel {...site.signup.brand} visual={<FloatingCards />} />
      <FormCard title={copy.title}>
        <LoginForm>
          <p className="form-note">
            <Link to={site.forgot.path}>{copy.forgot}</Link>
          </p>
          <p className="form-note">
            {copy.new_user} <Link to={site.signup.path}>{copy.create}</Link>
          </p>
        </LoginForm>
      </FormCard>
    </div>
  );
}
