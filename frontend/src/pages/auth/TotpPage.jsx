import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authError, supabase } from "../../api/supabase.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { DrawnIcon } from "../../components/ui/DrawnIcon.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { site } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { FormCard } from "../../templates/sections/FormCard.jsx";

const TITLE = "Two-factor verification";

function valueOf({ data, error }) {
  if (error) throw authError(error);
  return data;
}

/** Return the admin's authenticator, or set up a new one with its QR code. */
async function loadFactor() {
  const { all } = valueOf(await supabase.auth.mfa.listFactors());
  const verified = all.find(
    ({ factor_type: type, status }) => type === "totp" && status === "verified"
  );
  if (verified) return { id: verified.id };

  // An earlier set-up that was never finished blocks a new one.
  await Promise.all(all.map(({ id }) => supabase.auth.mfa.unenroll({ factorId: id })));
  const { id, totp } = valueOf(
    await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: site.brand.name })
  );
  return { id, qrCode: totp.qr_code, secret: totp.secret };
}

let pendingFactor = null;

/** Share one set-up between React's repeated effects, which would otherwise create two. */
function factorOnce() {
  pendingFactor ??= loadFactor().finally(() => {
    pendingFactor = null;
  });
  return pendingFactor;
}

export function TotpPage() {
  usePageMeta(TITLE);
  const navigate = useNavigate();
  const { state } = useLocation();
  const { refreshMe } = useAuth();
  const [factor, setFactor] = useState(null);
  const [code, setCode] = useState("");
  const { running, paused, error, setError, run } = useAction();

  useEffect(() => {
    factorOnce().then(setFactor, setError);
  }, [setError]);

  const handleSubmit = (event) => {
    event.preventDefault();
    run(async () => {
      valueOf(await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code }));
      const { session } = valueOf(await supabase.auth.getSession());
      await refreshMe(session);
      navigate(state?.from ?? "/admin/payments", { replace: true, state: { welcome: true } });
    });
  };

  return (
    <FormCard title={TITLE} icon={<DrawnIcon name="shield" />} secure>
      {error ? <Banner tone="error">{error.message}</Banner> : null}
      {factor === null && !error ? <Spinner label={site.states.loading} /> : null}
      {factor?.qrCode ? (
        <div className="totp-setup">
          <ol className="numbered-steps">
            <li>Open an authenticator app on your phone.</li>
            <li>Scan this code with it.</li>
            <li>Type the 6-digit code that the app shows.</li>
          </ol>
          <img src={factor.qrCode} alt="Authenticator set-up code" width="200" height="200" />
          <p className="helper-text">Or enter this key: {factor.secret}</p>
        </div>
      ) : null}
      {factor ? (
        <form onSubmit={handleSubmit}>
          <Field
            label="6-digit code from your authenticator app"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <Button type="submit" block loading={running} disabled={paused}>
            Verify
          </Button>
        </form>
      ) : null}
    </FormCard>
  );
}
