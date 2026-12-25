import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../api/supabase.js";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";

export function TotpPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const [factorId, setFactorId] = useState(null);
  const [qrCode, setQrCode] = useState(null);
  const [secret, setSecret] = useState(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadFactors() {
      if (!supabase) {
        setError("Authentication is not configured.");
        setLoading(false);
        return;
      }

      const { data: listed, error: listError } = await supabase.auth.mfa.listFactors();
      if (!active) return;
      if (listError) {
        setError(listError.message);
        setLoading(false);
        return;
      }

      const existing = listed?.totp?.find((factor) => factor.status === "verified");
      if (existing) {
        setFactorId(existing.id);
        setLoading(false);
        return;
      }

      const { data: enrolled, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "FocusDA Admin",
      });
      if (!active) return;
      if (enrollError) {
        setError(enrollError.message);
        setLoading(false);
        return;
      }
      setFactorId(enrolled.id);
      setQrCode(enrolled.totp?.qr_code || null);
      setSecret(enrolled.totp?.secret || null);
      setLoading(false);
    }

    loadFactors();
    return () => {
      active = false;
    };
  }, []);

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    if (!factorId || !supabase) return;

    setSubmitting(true);
    try {
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: code.trim(),
      });
      if (verifyError) {
        setError(verifyError.message);
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        await refreshMe(sessionData.session);
      }
      navigate("/admin/payments", { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormTemplate
      title="Two-factor verification"
      subtitle="Enter the 6-digit code from your authenticator app."
    >
      {loading ? <p className="status-text">Loading...</p> : null}
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}
      {qrCode ? (
        <div className="totp-setup">
          <img className="totp-qr" src={qrCode} alt="TOTP setup QR code" />
          {secret ? <p className="helper-text">Manual key: {secret}</p> : null}
        </div>
      ) : null}
      {!loading && factorId ? (
        <form onSubmit={handleVerify}>
          <div className="field-group">
            <label className="field-label" htmlFor="totp-code">
              Verification code
            </label>
            <input
              id="totp-code"
              className="field-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
            {submitting ? "Verifying..." : "Verify"}
          </button>
        </form>
      ) : null}
    </FormTemplate>
  );
}
